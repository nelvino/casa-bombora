import { cache } from "react";
import { promises as fs } from "fs";
import path from "path";
import type { Project } from "./types";
import { firebaseAdminEnabled } from "./firebaseAdmin";
import { migrateProject } from "./calc";

/**
 * Repository interface — the ONLY surface the rest of the app talks to.
 * Backend selection: Firestore when FIREBASE_SERVICE_ACCOUNT is configured,
 * local JSON file otherwise (dev/offline fallback).
 */
export interface ProjectsRepo {
  list(): Promise<Project[]>;
  get(id: string): Promise<Project | null>;
  getBySlug(slug: string): Promise<Project | null>;
  create(project: Project): Promise<Project>;
  update(id: string, patch: Partial<Project>): Promise<Project | null>;
  remove(id: string): Promise<boolean>;
}

const DATA_FILE = path.join(process.cwd(), "src", "data", "projects.json");
const COLLECTION = "projects";
const SLUGS = "slugs";

/** Thrown when a create/update tries to use a slug another project holds. */
export class SlugConflictError extends Error {
  constructor(public slug: string) {
    super(`slug "${slug}" is already in use`);
    this.name = "SlugConflictError";
  }
}

// ——— Local JSON file backend ———

let writeQueue: Promise<unknown> = Promise.resolve();
/** set when projects.json exists but can't be parsed — writes then refuse */
let corrupt = false;

async function readAll(): Promise<Project[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    corrupt = false;
    return (JSON.parse(raw) as Project[]).map(migrateProject);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    // A corrupt file returns [] but poisons writes — overwriting it would
    // silently destroy recoverable data.
    corrupt = true;
    console.error("[admin] projects.json unreadable:", e);
    return [];
  }
}

/** Serialised read-modify-write — no two mutations can interleave. */
async function mutate<T>(
  fn: (all: Project[]) => { next: Project[]; result: T },
): Promise<T> {
  const task = writeQueue.then(async () => {
    if (corrupt) throw new Error("projects.json is corrupt — refusing to overwrite");
    const all = await readAll();
    if (corrupt) throw new Error("projects.json is corrupt — refusing to overwrite");
    const { next, result } = fn(all);
    await fs.writeFile(DATA_FILE, JSON.stringify(next, null, 2));
    return result;
  });
  writeQueue = task.catch(() => {});
  return task;
}

class JsonFileStore implements ProjectsRepo {
  async list() {
    const all = await readAll();
    return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string) {
    return (await readAll()).find((p) => p.id === id) ?? null;
  }

  async getBySlug(slug: string) {
    return (await readAll()).find((p) => p.slug === slug) ?? null;
  }

  create(project: Project) {
    return mutate((all) => {
      if (all.some((p) => p.slug === project.slug)) throw new SlugConflictError(project.slug);
      return { next: [...all, project], result: project };
    });
  }

  update(id: string, patch: Partial<Project>) {
    return mutate((all) => {
      const i = all.findIndex((p) => p.id === id);
      if (i === -1) return { next: all, result: null };
      if (
        patch.slug &&
        patch.slug !== all[i].slug &&
        all.some((p) => p.id !== id && p.slug === patch.slug)
      )
        throw new SlugConflictError(patch.slug);
      const updated = {
        ...all[i],
        ...patch,
        id,
        updatedAt: new Date().toISOString(),
      };
      const next = [...all];
      next[i] = updated;
      return { next, result: updated as Project };
    });
  }

  remove(id: string) {
    return mutate((all) => {
      const next = all.filter((p) => p.id !== id);
      return { next, result: next.length !== all.length };
    });
  }
}

// ——— Firestore backend ———

async function firestore() {
  const { adminDb } = await import("./firebaseAdmin");
  return adminDb();
}

/** One-time seed: on first run, import the local JSON seed if the collection is empty. */
let seeded = false;
async function ensureSeeded() {
  if (seeded) return;
  seeded = true;
  const db = await firestore();
  const snap = await db.collection(COLLECTION).limit(1).get();
  if (!snap.empty) return;
  const seed = await readAll();
  if (seed.length === 0) return;
  const batch = db.batch();
  for (const p of seed) batch.set(db.collection(COLLECTION).doc(p.id), p);
  await batch.commit();
}

class FirestoreStore implements ProjectsRepo {
  private col = async () => {
    await ensureSeeded();
    return (await firestore()).collection(COLLECTION);
  };

  private async docToProject(d: FirebaseFirestore.DocumentSnapshot) {
    return d.exists ? migrateProject(d.data() as Project) : null;
  }

  async list() {
    const col = await this.col();
    const snap = await col.orderBy("updatedAt", "desc").get();
    return snap.docs.map((d) => migrateProject(d.data() as Project));
  }

  async get(id: string) {
    const col = await this.col();
    return this.docToProject(await col.doc(id).get());
  }

  async getBySlug(slug: string) {
    const col = await this.col();
    const snap = await col.where("slug", "==", slug).limit(1).get();
    return snap.empty ? null : migrateProject(snap.docs[0].data() as Project);
  }

  /**
   * Slug uniqueness is enforced with `slugs/{slug}` claim docs written in
   * the same transaction as the project write — a claim doc can't exist
   * uncommitted, so two concurrent writers can't both take a slug. The
   * `where(slug==)` read additionally catches projects that predate claims.
   * (Firestore requires all reads to precede writes inside a transaction.)
   */
  private async claimSlug(
    tx: FirebaseFirestore.Transaction,
    db: FirebaseFirestore.Firestore,
    col: FirebaseFirestore.CollectionReference,
    slug: string,
    projectId: string,
  ) {
    const claimRef = db.collection(SLUGS).doc(slug);
    const [claim, existing] = await Promise.all([
      tx.get(claimRef),
      tx.get(col.where("slug", "==", slug).limit(2)),
    ]);
    if (claim.exists && claim.data()?.projectId !== projectId) {
      // Orphaned claim — e.g. the project was deleted via the console —
      // would otherwise block the slug forever; reclaim it.
      const owner = await tx.get(col.doc(String(claim.data()?.projectId)));
      if (owner.exists) throw new SlugConflictError(slug);
    }
    if (existing.docs.some((d) => d.id !== projectId)) throw new SlugConflictError(slug);
    return claimRef;
  }

  async create(project: Project) {
    const col = await this.col();
    const db = await firestore();
    await db.runTransaction(async (tx) => {
      const claimRef = await this.claimSlug(tx, db, col, project.slug, project.id);
      tx.set(claimRef, { projectId: project.id });
      tx.set(col.doc(project.id), project);
    });
    return project;
  }

  async update(id: string, patch: Partial<Project>) {
    const col = await this.col();
    const db = await firestore();
    const ref = col.doc(id);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return null;
      const current = migrateProject(snap.data() as Project);
      let claimRef: FirebaseFirestore.DocumentReference | null = null;
      let oldClaimRef: FirebaseFirestore.DocumentReference | null = null;
      if (patch.slug && patch.slug !== current.slug) {
        claimRef = await this.claimSlug(tx, db, col, patch.slug, id);
        // A legacy doc could have an empty slug — doc("") is an invalid
        // path and would 500 the transaction.
        if (current.slug) {
          const old = await tx.get(db.collection(SLUGS).doc(current.slug));
          if (old.exists && old.data()?.projectId === id)
            oldClaimRef = db.collection(SLUGS).doc(current.slug);
        }
      }
      const updated = {
        ...current,
        ...patch,
        id,
        updatedAt: new Date().toISOString(),
      };
      if (claimRef) tx.set(claimRef, { projectId: id });
      if (oldClaimRef) tx.delete(oldClaimRef);
      tx.set(ref, updated);
      return updated;
    });
  }

  async remove(id: string) {
    const col = await this.col();
    const db = await firestore();
    const ref = col.doc(id);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return false;
      const slug = (snap.data() as Project).slug;
      let claimRef: FirebaseFirestore.DocumentReference | null = null;
      if (slug) {
        claimRef = db.collection(SLUGS).doc(slug);
        const claim = await tx.get(claimRef);
        if (!claim.exists || claim.data()?.projectId !== id) claimRef = null;
      }
      if (claimRef) tx.delete(claimRef);
      tx.delete(ref);
      return true;
    });
  }
}

/**
 * Wraps Firestore so any runtime failure (bad credential, network, rules)
 * falls back to the local JSON store instead of crashing the request.
 *
 * READS degrade to the fallback so the panel stays viewable. WRITES are
 * always attempted against the primary and re-thrown on failure — persisting
 * to a different backend than the one reads will later recover to would
 * silently lose data. A successful primary call also clears the broken flag,
 * so the store self-heals after transient failures.
 */
class ResilientRepo implements ProjectsRepo {
  private primary = new FirestoreStore();
  private fallback = new JsonFileStore();
  private broken = false;

  private async run<T>(
    op: (r: ProjectsRepo) => Promise<T>,
    write = false,
  ): Promise<T> {
    try {
      const res = await op(this.primary);
      if (this.broken) {
        this.broken = false;
        console.error("[admin] Firestore recovered — back on primary store");
      }
      return res;
    } catch (e) {
      // A user-facing conflict isn't an infrastructure failure.
      if (e instanceof SlugConflictError) throw e;
      if (!this.broken)
        console.error("[admin] Firestore failed — reads fall back to JSON store:", e);
      this.broken = true;
      if (write) throw e;
      return op(this.fallback);
    }
  }

  list() {
    return this.run((r) => r.list());
  }
  get(id: string) {
    return this.run((r) => r.get(id));
  }
  getBySlug(slug: string) {
    return this.run((r) => r.getBySlug(slug));
  }
  create(project: Project) {
    return this.run((r) => r.create(project), true);
  }
  update(id: string, patch: Partial<Project>) {
    return this.run((r) => r.update(id, patch), true);
  }
  remove(id: string) {
    return this.run((r) => r.remove(id), true);
  }
}

export const projects: ProjectsRepo = firebaseAdminEnabled()
  ? new ResilientRepo()
  : new JsonFileStore();

/**
 * React request-memoized list — server components calling this during the
 * same request share one backend round-trip (layout + dashboard page both
 * need it).
 */
export const listProjects = cache(() => projects.list());

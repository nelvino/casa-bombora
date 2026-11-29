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
    return mutate((all) => ({ next: [...all, project], result: project }));
  }

  update(id: string, patch: Partial<Project>) {
    return mutate((all) => {
      const i = all.findIndex((p) => p.id === id);
      if (i === -1) return { next: all, result: null };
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

  async create(project: Project) {
    const col = await this.col();
    await col.doc(project.id).set(project);
    return project;
  }

  async update(id: string, patch: Partial<Project>) {
    const col = await this.col();
    const ref = col.doc(id);
    // Read + write inside a transaction so concurrent edits can't
    // silently clobber each other's fields.
    return (await firestore()).runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return null;
      const updated = {
        ...migrateProject(snap.data() as Project),
        ...patch,
        id,
        updatedAt: new Date().toISOString(),
      };
      tx.set(ref, updated);
      return updated;
    });
  }

  async remove(id: string) {
    const col = await this.col();
    const ref = col.doc(id);
    if (!(await ref.get()).exists) return false;
    await ref.delete();
    return true;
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

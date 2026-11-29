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

async function readAll(): Promise<Project[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    return (JSON.parse(raw) as Project[]).map(migrateProject);
  } catch {
    return [];
  }
}

async function writeAll(projects: Project[]): Promise<void> {
  const task = writeQueue.then(() =>
    fs.writeFile(DATA_FILE, JSON.stringify(projects, null, 2)),
  );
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

  async create(project: Project) {
    const all = await readAll();
    all.push(project);
    await writeAll(all);
    return project;
  }

  async update(id: string, patch: Partial<Project>) {
    const all = await readAll();
    const i = all.findIndex((p) => p.id === id);
    if (i === -1) return null;
    all[i] = { ...all[i], ...patch, id, updatedAt: new Date().toISOString() };
    await writeAll(all);
    return all[i];
  }

  async remove(id: string) {
    const all = await readAll();
    const next = all.filter((p) => p.id !== id);
    if (next.length === all.length) return false;
    await writeAll(next);
    return true;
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
    const existing = await ref.get();
    if (!existing.exists) return null;
    const updated = {
      ...migrateProject(existing.data() as Project),
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
    };
    await ref.set(updated);
    return updated;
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
 * Once a call fails, every subsequent call uses the fallback for the
 * lifetime of the process — the admin stays up, data may look empty,
 * and the error is logged for diagnosis.
 */
class ResilientRepo implements ProjectsRepo {
  private primary = new FirestoreStore();
  private fallback = new JsonFileStore();
  private broken = false;

  private async run<T>(op: (r: ProjectsRepo) => Promise<T>): Promise<T> {
    if (this.broken) return op(this.fallback);
    try {
      return await op(this.primary);
    } catch (e) {
      console.error("[admin] Firestore failed — falling back to JSON store:", e);
      this.broken = true;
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
    return this.run((r) => r.create(project));
  }
  update(id: string, patch: Partial<Project>) {
    return this.run((r) => r.update(id, patch));
  }
  remove(id: string) {
    return this.run((r) => r.remove(id));
  }
}

export const projects: ProjectsRepo = firebaseAdminEnabled()
  ? new ResilientRepo()
  : new JsonFileStore();

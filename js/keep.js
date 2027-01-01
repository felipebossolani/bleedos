// Disks that were written on stay in this browser, in IndexedDB. Nothing leaves the computer.
const SIZE = 368640;

let base = null;
/** The disks that differ from the original. */
const changed = new Set();

const done = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const store = (mode) => base.transaction("disks", mode).objectStore("disks");

/** Without storage, as in some private windows, disks last until the page closes. */
export async function openKept() {
  try {
    const request = indexedDB.open("bleedos", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("disks");
    base = await done(request);
    for (const id of await done(store("readonly").getAllKeys())) changed.add(id);
  } catch (error) {
    base = null;
    console.warn("disks will not be kept", error);
  }
}

export const isKept = (id) => changed.has(id);

export async function kept(id) {
  if (!base || !changed.has(id)) return undefined;
  const image = await done(store("readonly").get(id));
  return image?.length === SIZE ? image : undefined;
}

export async function keep(id, image) {
  if (!base) return;
  try {
    await done(store("readwrite").put(image, id));
    changed.add(id);
  } catch (error) {
    console.warn("the disk was not kept", error);
  }
}

export async function forget(id) {
  changed.delete(id);
  if (base) await done(store("readwrite").delete(id));
}

export async function forgetAll() {
  changed.clear();
  if (base) await done(store("readwrite").clear());
}

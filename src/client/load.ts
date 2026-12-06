// Fetching the built data in public/data/

export const load = async <T>(name: string): Promise<T> => {
    // a save in /dev rebuilds these, so never take an old copy
    const res = await fetch(`/data/${name}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    return (await res.json()) as T;
};

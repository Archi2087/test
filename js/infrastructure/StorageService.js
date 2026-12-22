/**
 * Единая точка доступа к Web Storage.
 * Репозитории работают с этим классом, а не обращаются к localStorage напрямую.
 */
export class StorageService {
    constructor(storage) {
        this.isPersistent = true;
        if (storage !== undefined) {
            this.storage = storage;
            return;
        }

        // Доступ к localStorage сам по себе может выбросить SecurityError
        // (например, file://, приватный режим или запрещённое хранилище).
        try {
            const candidate = globalThis.localStorage;
            if (candidate) {
                // Проверяем доступность записи заранее, чтобы не падать при первом сохранении.
                const probeKey = '__testpro_storage_probe__';
                candidate.setItem(probeKey, '1');
                candidate.removeItem(probeKey);
                this.storage = candidate;
                return;
            }
        } catch (error) {
            console.warn('[Test Pro] Постоянное хранилище недоступно; используется временное хранилище.', error);
        }

        this.isPersistent = false;
        this.storage = createMemoryStorage();
    }

    // Методы-совместимости с интерфейсом Storage — для постепенной миграции старого кода.
    getItem(key) { return this.storage.getItem(key); }
    setItem(key, value) { this.storage.setItem(key, String(value)); }
    removeItem(key) { this.storage.removeItem(key); }
    clear() { this.storage.clear(); }

    getString(key, fallback = null) {
        const value = this.storage.getItem(key);
        return value === null ? fallback : value;
    }

    getJSON(key, fallback) {
        const raw = this.storage.getItem(key);
        if (raw === null) return fallback;
        try {
            return JSON.parse(raw);
        } catch (error) {
            console.warn(`Не удалось прочитать данные «${key}»:`, error);
            return fallback;
        }
    }

    setString(key, value) {
        this.storage.setItem(key, String(value));
    }

    setJSON(key, value) {
        this.storage.setItem(key, JSON.stringify(value));
    }

    remove(key) {
        this.storage.removeItem(key);
    }

}


/** Временное хранилище для окружений, где браузер запрещает Web Storage. */
export function createMemoryStorage() {
    const values = new Map();
    return {
        getItem(key) { return values.has(String(key)) ? values.get(String(key)) : null; },
        setItem(key, value) { values.set(String(key), String(value)); },
        removeItem(key) { values.delete(String(key)); },
        clear() { values.clear(); }
    };
}

/**
 * BaseEngine defines the interface that all storage engines must implement.
 * Every engine receives the database name and schema on initialization,
 * and must implement the four core operations: insert, fetchAll, remove, and wipe.
 * All methods are async to ensure a consistent interface across all engines.
 */
class BaseEngine {

    /**
     * Initializes the engine with the database name and schema.
     * Must be called before any other method.
     * Returns true if initialization succeeded, false otherwise.
     * @param {string} databaseName
     * @param {object} schema
     * @returns {Promise<boolean>}
     */
    async initialize(databaseName, schema) {
        throw new Error('initialize() must be implemented by the engine');
    }

    /**
     * Inserts a single validated record into the store.
     * The record at this point is already validated and has the silent key assigned.
     * Returns true if insert succeeded, false otherwise.
     * @param {object} record
     * @returns {Promise<boolean>}
     */
    async insert(record) {
        throw new Error('insert() must be implemented by the engine');
    }

    /**
     * Fetches all records from the store as an array of objects.
     * Returns an empty array if no records exist.
     * @returns {Promise<Array>}
     */
    async fetchAll() {
        throw new Error('fetchAll() must be implemented by the engine');
    }

    /**
     * Removes a single record by its silent key (UUID v4).
     * Returns true if removal succeeded, false otherwise.
     * @param {string} silentKey
     * @returns {Promise<boolean>}
     */
    async remove(silentKey) {
        throw new Error('remove() must be implemented by the engine');
    }

    /**
     * Replaces a single record by its silent key with the updated record.
     * Returns true if update succeeded, false otherwise.
     * @param {string} silentKey
     * @param {object} updatedRecord
     * @returns {Promise<boolean>}
     */
    async replace(silentKey, updatedRecord) {
        throw new Error('replace() must be implemented by the engine');
    }
}

/**
 * InMemoryEngine stores all records in a plain JavaScript object.
 * Data does not persist across page refreshes.
 * This engine is useful for testing and short-lived session data.
 */
class InMemoryEngine extends BaseEngine {

    constructor() {
        super();
        this._store = {};
        this._databaseName = null;
        this._schema = null;
    }

    /**
     * Initializes the in-memory store with the database name and schema.
     * Always succeeds since there are no browser APIs involved.
     * @param {string} databaseName
     * @param {object} schema
     * @returns {Promise<boolean>}
     */
    async initialize(databaseName, schema) {
        this._databaseName = databaseName;
        this._schema = schema;
        this._store = {};
        return true;
    }

    /**
     * Inserts a record into the in-memory store using the silent key as the index.
     * @param {object} record
     * @returns {Promise<boolean>}
     */
    async insert(record) {
        this._store[record.key] = record;
        return true;
    }

    /**
     * Returns all records in the store as an array.
     * @returns {Promise<Array>}
     */
    async fetchAll() {
        return Object.values(this._store);
    }

    /**
     * Removes a record from the store by its silent key.
     * @param {string} silentKey
     * @returns {Promise<boolean>}
     */
    async remove(silentKey) {
        if (!this._store[silentKey]) {
            return false;
        }
        delete this._store[silentKey];
        return true;
    }

    /**
     * Replaces a record in the store by its silent key with the updated record.
     * @param {string} silentKey
     * @param {object} updatedRecord
     * @returns {Promise<boolean>}
     */
    async replace(silentKey, updatedRecord) {
        if (!this._store[silentKey]) {
            return false;
        }
        this._store[silentKey] = updatedRecord;
        return true;
    }
}

/**
 * LocalStorageEngine stores all records in the browser's localStorage.
 * Data persists across page refreshes but is limited to about 5MB.
 * All records for a database are stored under a single namespaced key.
 */
class LocalStorageEngine extends BaseEngine {

    constructor() {
        super();
        this._storageKey = null;
        this._schema = null;
    }

    /**
     * Initializes the engine by setting up the namespaced storage key.
     * If no existing data is found under the key, an empty store is created.
     * @param {string} databaseName
     * @param {object} schema
     * @returns {Promise<boolean>}
     */
    async initialize(databaseName, schema) {
        try {
            this._storageKey = 'pookiedb_' + databaseName;
            this._schema = schema;
            if (!localStorage.getItem(this._storageKey)) {
                localStorage.setItem(this._storageKey, JSON.stringify({}));
            }
            return true;
        } catch (initializationError) {
            return false;
        }
    }

    /**
     * Reads the current store from localStorage and returns it as an object.
     * Returns an empty object if parsing fails.
     * @returns {object}
     */
    _readStore() {
        try {
            return JSON.parse(localStorage.getItem(this._storageKey)) || {};
        } catch (readError) {
            return {};
        }
    }

    /**
     * Writes the given store object back to localStorage.
     * Returns true if write succeeded, false otherwise.
     * @param {object} store
     * @returns {boolean}
     */
    _writeStore(store) {
        try {
            localStorage.setItem(this._storageKey, JSON.stringify(store));
            return true;
        } catch (writeError) {
            return false;
        }
    }

    /**
     * Inserts a record into the store using the silent key as the index.
     * @param {object} record
     * @returns {Promise<boolean>}
     */
    async insert(record) {
        const store = this._readStore();
        store[record.key] = record;
        return this._writeStore(store);
    }

    /**
     * Returns all records in the store as an array.
     * @returns {Promise<Array>}
     */
    async fetchAll() {
        const store = this._readStore();
        return Object.values(store);
    }

    /**
     * Removes a record from the store by its silent key.
     * @param {string} silentKey
     * @returns {Promise<boolean>}
     */
    async remove(silentKey) {
        const store = this._readStore();
        if (!store[silentKey]) {
            return false;
        }
        delete store[silentKey];
        return this._writeStore(store);
    }

    /**
     * Replaces a record in the store by its silent key with the updated record.
     * @param {string} silentKey
     * @param {object} updatedRecord
     * @returns {Promise<boolean>}
     */
    async replace(silentKey, updatedRecord) {
        const store = this._readStore();
        if (!store[silentKey]) {
            return false;
        }
        store[silentKey] = updatedRecord;
        return this._writeStore(store);
    }
}

/**
 * IndexedDBEngine stores all records in the browser's IndexedDB.
 * Data persists across page refreshes and supports much larger storage than localStorage.
 * This is the default fallback engine when the chosen engine fails to initialize.
 */
class IndexedDBEngine extends BaseEngine {

    constructor() {
        super();
        this._databaseName = null;
        this._schema = null;
        this._storeName = 'records';
        this._db = null;
    }

    /**
     * Initializes the IndexedDB database and creates the object store if it does not exist.
     * @param {string} databaseName
     * @param {object} schema
     * @returns {Promise<boolean>}
     */
    async initialize(databaseName, schema) {
        this._databaseName = databaseName;
        this._schema = schema;

        var self = this;
        return new Promise(function (resolve) {
            const openRequest = indexedDB.open('pookiedb_' + databaseName, 1);

            openRequest.onupgradeneeded = function (event) {
                const database = event.target.result;
                if (!database.objectStoreNames.contains('records')) {
                    database.createObjectStore('records', { keyPath: 'key' });
                }
            };

            openRequest.onsuccess = function (event) {
                self._db = event.target.result;
                resolve(true);
            };

            openRequest.onerror = function () {
                resolve(false);
            };
        });
    }

    /**
     * Opens a transaction on the records store and returns the object store.
     * @param {string} mode - 'readonly' or 'readwrite'
     * @returns {IDBObjectStore}
     */
    _getStore(mode) {
        const transaction = this._db.transaction(this._storeName, mode);
        return transaction.objectStore(this._storeName);
    }

    /**
     * Inserts a record into the IndexedDB store using the silent key as the keyPath.
     * @param {object} record
     * @returns {Promise<boolean>}
     */
    async insert(record) {
        return new Promise(function (resolve) {
            try {
                const store = this._getStore('readwrite');
                const insertRequest = store.add(record);
                insertRequest.onsuccess = function () { resolve(true); };
                insertRequest.onerror = function () { resolve(false); };
            } catch (insertError) {
                resolve(false);
            }
        }.bind(this));
    }

    /**
     * Returns all records in the IndexedDB store as an array.
     * @returns {Promise<Array>}
     */
    async fetchAll() {
        return new Promise(function (resolve) {
            try {
                const store = this._getStore('readonly');
                const getAllRequest = store.getAll();
                getAllRequest.onsuccess = function () { resolve(getAllRequest.result || []); };
                getAllRequest.onerror = function () { resolve([]); };
            } catch (fetchError) {
                resolve([]);
            }
        }.bind(this));
    }

    /**
     * Removes a record from the IndexedDB store by its silent key.
     * @param {string} silentKey
     * @returns {Promise<boolean>}
     */
    async remove(silentKey) {
        return new Promise(function (resolve) {
            try {
                const store = this._getStore('readwrite');
                const removeRequest = store.delete(silentKey);
                removeRequest.onsuccess = function () { resolve(true); };
                removeRequest.onerror = function () { resolve(false); };
            } catch (removeError) {
                resolve(false);
            }
        }.bind(this));
    }

    /**
     * Replaces a record in the IndexedDB store by its silent key with the updated record.
     * @param {string} silentKey
     * @param {object} updatedRecord
     * @returns {Promise<boolean>}
     */
    async replace(silentKey, updatedRecord) {
        return new Promise(function (resolve) {
            try {
                const store = this._getStore('readwrite');
                const replaceRequest = store.put(updatedRecord);
                replaceRequest.onsuccess = function () { resolve(true); };
                replaceRequest.onerror = function () { resolve(false); };
            } catch (replaceError) {
                resolve(false);
            }
        }.bind(this));
    }
}

/**
 * OPFSEngine stores all records using the Origin Private File System API.
 * Data persists across page refreshes and is private to the origin.
 * This engine is only available in modern browsers that support the File System Access API.
 * All write operations are serialized through a queue to prevent concurrent file access.
 */
class OPFSEngine extends BaseEngine {

    constructor() {
        super();
        this._databaseName = null;
        this._schema = null;
        this._fileName = null;
        this._rootDirectory = null;
        this._writeQueue = Promise.resolve();
    }

    /**
     * Initializes the OPFS engine by getting the root directory and ensuring
     * the database file exists. Creates an empty store if the file is new.
     * @param {string} databaseName
     * @param {object} schema
     * @returns {Promise<boolean>}
     */
    async initialize(databaseName, schema) {
        try {
            if (!navigator.storage || !navigator.storage.getDirectory) {
                return false;
            }
            this._databaseName = databaseName;
            this._schema = schema;
            this._fileName = 'pookiedb_' + databaseName + '.json';
            this._rootDirectory = await navigator.storage.getDirectory();

            const existingFile = await this._readStore();
            if (existingFile === null) {
                await this._writeStore({});
            }
            return true;
        } catch (initializationError) {
            return false;
        }
    }

    /**
     * Reads the current store from the OPFS file and returns it as an object.
     * Returns null if the file does not exist, empty object if parsing fails.
     * @returns {Promise<object|null>}
     */
    async _readStore() {
        try {
            const fileHandle = await this._rootDirectory.getFileHandle(this._fileName);
            const file = await fileHandle.getFile();
            const text = await file.text();
            return JSON.parse(text) || {};
        } catch (readError) {
            if (readError.name === 'NotFoundError') {
                return null;
            }
            return {};
        }
    }

    /**
     * Writes the given store object to the OPFS file.
     * Returns true if write succeeded, false otherwise.
     * @param {object} store
     * @returns {Promise<boolean>}
     */
    async _writeStore(store) {
        try {
            const fileHandle = await this._rootDirectory.getFileHandle(
                this._fileName,
                { create: true }
            );
            const writable = await fileHandle.createWritable();
            await writable.write(JSON.stringify(store));
            await writable.close();
            return true;
        } catch (writeError) {
            return false;
        }
    }

    /**
     * Inserts a record into the OPFS store using the silent key as the index.
     * Queued to prevent concurrent writes corrupting the file.
     * @param {object} record
     * @returns {Promise<boolean>}
     */
    async insert(record) {
        this._writeQueue = this._writeQueue.then(function () {
            return this._readStore().then(function (store) {
                if (store === null) { return false; }
                store[record.key] = record;
                return this._writeStore(store);
            }.bind(this));
        }.bind(this));
        return this._writeQueue;
    }

    /**
     * Returns all records in the OPFS store as an array.
     * @returns {Promise<Array>}
     */
    async fetchAll() {
        const store = await this._readStore();
        if (store === null) {
            return [];
        }
        return Object.values(store);
    }

    /**
     * Removes a record from the OPFS store by its silent key.
     * Queued to prevent concurrent writes corrupting the file.
     * @param {string} silentKey
     * @returns {Promise<boolean>}
     */
    async remove(silentKey) {
        this._writeQueue = this._writeQueue.then(function () {
            return this._readStore().then(function (store) {
                if (store === null || !store[silentKey]) { return false; }
                delete store[silentKey];
                return this._writeStore(store);
            }.bind(this));
        }.bind(this));
        return this._writeQueue;
    }

    /**
     * Replaces a record in the OPFS store by its silent key with the updated record.
     * Queued to prevent concurrent writes corrupting the file.
     * @param {string} silentKey
     * @param {object} updatedRecord
     * @returns {Promise<boolean>}
     */
    async replace(silentKey, updatedRecord) {
        this._writeQueue = this._writeQueue.then(function () {
            return this._readStore().then(function (store) {
                if (store === null || !store[silentKey]) { return false; }
                store[silentKey] = updatedRecord;
                return this._writeStore(store);
            }.bind(this));
        }.bind(this));
        return this._writeQueue;
    }
}

/**
 * WASMSQLiteEngine stores all records using SQLite running in the browser via WebAssembly.
 * Uses sql.js loaded from CDN. Data is kept in memory and persisted to localStorage
 * as a serialized binary database to survive page refreshes.
 * This engine is only available in browsers that support WebAssembly.
 */
class WASMSQLiteEngine extends BaseEngine {

    constructor() {
        super();
        this._databaseName = null;
        this._schema = null;
        this._db = null;
        this._storageKey = null;
        this._tableName = 'records';
        this._cdnUrl = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/sql-wasm.js';
        this._wasmUrl = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/sql-wasm.wasm';
    }

    /**
     * Injects the sql.js CDN script into the page if it is not already present.
     * Waits for the script to fully load before resolving.
     * Returns true if the script loaded successfully, false otherwise.
     * @returns {Promise<boolean>}
     */
    async _loadSqlJs() {
        return new Promise(function (resolve) {
            if (window.initSqlJs) {
                resolve(true);
                return;
            }
            const existingScript = document.querySelector('script[data-pookiedb-sqljs]');
            if (existingScript) {
                existingScript.addEventListener('load', function () { resolve(true); });
                existingScript.addEventListener('error', function () { resolve(false); });
                return;
            }
            const script = document.createElement('script');
            script.src = this._cdnUrl;
            script.setAttribute('data-pookiedb-sqljs', 'true');
            script.addEventListener('load', function () { resolve(true); });
            script.addEventListener('error', function () { resolve(false); });
            document.head.appendChild(script);
        }.bind(this));
    }

    /**
     * Reads the serialized database from localStorage and returns it as a Uint8Array.
     * Returns null if no existing database is found.
     * @returns {Uint8Array|null}
     */
    _readPersistedDatabase() {
        try {
            const serialized = localStorage.getItem(this._storageKey);
            if (!serialized) {
                return null;
            }
            const parsed = JSON.parse(serialized);
            return new Uint8Array(parsed);
        } catch (readError) {
            return null;
        }
    }

    /**
     * Serializes the current in-memory SQLite database and saves it to localStorage.
     * Returns true if persistence succeeded, false otherwise.
     * @returns {boolean}
     */
    _persistDatabase() {
        try {
            const data = this._db.export();
            localStorage.setItem(this._storageKey, JSON.stringify(Array.from(data)));
            return true;
        } catch (persistError) {
            return false;
        }
    }

    /**
     * Initializes the WASMSQLite engine by loading sql.js from CDN,
     * creating or restoring the database, and ensuring the records table exists.
     * @param {string} databaseName
     * @param {object} schema
     * @returns {Promise<boolean>}
     */
    async initialize(databaseName, schema) {
        try {
            if (!window.WebAssembly) {
                return false;
            }

            this._databaseName = databaseName;
            this._schema = schema;
            this._storageKey = 'pookiedb_wasm_' + databaseName;

            const loaded = await this._loadSqlJs();
            if (!loaded) {
                return false;
            }

            const SqlJs = await window.initSqlJs({ locateFile: function () { return this._wasmUrl; }.bind(this) });

            const existingDatabase = this._readPersistedDatabase();
            if (existingDatabase) {
                this._db = new SqlJs.Database(existingDatabase);
            } else {
                this._db = new SqlJs.Database();
            }

            this._db.run(
                'CREATE TABLE IF NOT EXISTS ' + this._tableName + ' (key TEXT PRIMARY KEY, record TEXT NOT NULL)'
            );

            this._persistDatabase();
            return true;
        } catch (initializationError) {
            return false;
        }
    }

    /**
     * Inserts a record into the SQLite table using the silent key as the primary key.
     * The full record object is serialized to JSON and stored in the record column.
     * @param {object} record
     * @returns {Promise<boolean>}
     */
    async insert(record) {
        try {
            this._db.run(
                'INSERT INTO ' + this._tableName + ' (key, record) VALUES (?, ?)',
                [record.key, JSON.stringify(record)]
            );
            this._persistDatabase();
            return true;
        } catch (insertError) {
            return false;
        }
    }

    /**
     * Returns all records in the SQLite table as an array of objects.
     * @returns {Promise<Array>}
     */
    async fetchAll() {
        try {
            const results = this._db.exec('SELECT record FROM ' + this._tableName);
            if (!results.length || !results[0].values.length) {
                return [];
            }
            return results[0].values.map(function (row) {
                return JSON.parse(row[0]);
            });
        } catch (fetchError) {
            return [];
        }
    }

    /**
     * Removes a record from the SQLite table by its silent key.
     * @param {string} silentKey
     * @returns {Promise<boolean>}
     */
    async remove(silentKey) {
        try {
            this._db.run(
                'DELETE FROM ' + this._tableName + ' WHERE key = ?',
                [silentKey]
            );
            this._persistDatabase();
            return true;
        } catch (removeError) {
            return false;
        }
    }

    /**
     * Replaces a record in the SQLite table by its silent key with the updated record.
     * @param {string} silentKey
     * @param {object} updatedRecord
     * @returns {Promise<boolean>}
     */
    async replace(silentKey, updatedRecord) {
        try {
            this._db.run(
                'UPDATE ' + this._tableName + ' SET record = ? WHERE key = ?',
                [JSON.stringify(updatedRecord), silentKey]
            );
            this._persistDatabase();
            return true;
        } catch (replaceError) {
            return false;
        }
    }
}

/**
 * QuerySet provides a chainable, lazy query interface over a storage engine.
 * No database operation runs until a terminal method is called.
 * Terminal methods are: all, first, last, get, count, exists, delete, update.
 * All terminal methods return a consistent { data, error } or { data, warning } shape.
 */
class QuerySet {

    /**
     * @param {BaseEngine} engine
     * @param {object} schema
     */
    constructor(engine, schema) {
        this._engine = engine;
        this._schema = schema;
        this._filters = [];
        this._excludes = [];
        this._ordering = null;
    }

    /**
     * Creates a new QuerySet instance carrying over the current state.
     * Used internally to enable chaining without mutating the original QuerySet.
     * @returns {QuerySet}
     */
    _clone() {
        const cloned = new QuerySet(this._engine, this._schema);
        cloned._filters = this._filters.slice();
        cloned._excludes = this._excludes.slice();
        cloned._ordering = this._ordering;
        return cloned;
    }

    /**
     * Applies all accumulated filters and excludes to a list of records.
     * Returns only the records that match all filters and fail all excludes.
     * @param {Array} records
     * @returns {Array}
     */
    _applyFilters(records) {
        return records.filter(function (record) {
            const passesFilters = this._filters.every(function (filterCondition) {
                return Object.keys(filterCondition).every(function (field) {
                    return record[field] === filterCondition[field];
                });
            });
            const passesExcludes = this._excludes.every(function (excludeCondition) {
                return !Object.keys(excludeCondition).every(function (field) {
                    return record[field] === excludeCondition[field];
                });
            });
            return passesFilters && passesExcludes;
        }.bind(this));
    }

    /**
     * Applies the current ordering to a list of records.
     * A leading '-' on the field name means descending order.
     * @param {Array} records
     * @returns {Array}
     */
    _applyOrdering(records) {
        if (!this._ordering) {
            return records;
        }
        const descending = this._ordering.startsWith('-');
        const field = descending ? this._ordering.slice(1) : this._ordering;
        return records.slice().sort(function (recordA, recordB) {
            if (recordA[field] < recordB[field]) { return descending ? 1 : -1; }
            if (recordA[field] > recordB[field]) { return descending ? -1 : 1; }
            return 0;
        });
    }

    /**
     * Fetches all records from the engine, applies filters and ordering.
     * @returns {Promise<Array>}
     */
    async _resolve() {
        const allRecords = await this._engine.fetchAll();
        const filtered = this._applyFilters(allRecords);
        return this._applyOrdering(filtered);
    }

    /**
     * Adds a filter condition to the QuerySet.
     * Multiple calls to filter are ANDed together.
     * Returns a new QuerySet to enable chaining.
     * @param {object} conditions
     * @returns {QuerySet}
     */
    filter(conditions) {
        const cloned = this._clone();
        cloned._filters.push(conditions);
        return cloned;
    }

    /**
     * Adds an exclude condition to the QuerySet.
     * Records matching the exclude condition are removed from results.
     * Returns a new QuerySet to enable chaining.
     * @param {object} conditions
     * @returns {QuerySet}
     */
    exclude(conditions) {
        const cloned = this._clone();
        cloned._excludes.push(conditions);
        return cloned;
    }

    /**
     * Sets the ordering field for the QuerySet.
     * Prefix the field name with '-' for descending order.
     * Returns a new QuerySet to enable chaining.
     * @param {string} field
     * @returns {QuerySet}
     */
    order_by(field) {
        const cloned = this._clone();
        cloned._ordering = field;
        return cloned;
    }

    /**
     * Terminal method. Returns all matching records as an array.
     * @returns {Promise<{data: Array, error: null} | {data: null, error: {message: string}}>}
     */
    async all() {
        try {
            const records = await this._resolve();
            return { data: records };
        } catch (resolveError) {
            return { data: null, error: { message: 'Failed to fetch records: ' + resolveError.message } };
        }
    }

    /**
     * Terminal method. Returns the first matching record or null if none found.
     * @returns {Promise<{data: object|null, error: null} | {data: null, error: {message: string}}>}
     */
    async first() {
        try {
            const records = await this._resolve();
            return { data: records.length > 0 ? records[0] : null };
        } catch (resolveError) {
            return { data: null, error: { message: 'Failed to fetch first record: ' + resolveError.message } };
        }
    }

    /**
     * Terminal method. Returns the last matching record or null if none found.
     * @returns {Promise<{data: object|null, error: null} | {data: null, error: {message: string}}>}
     */
    async last() {
        try {
            const records = await this._resolve();
            return { data: records.length > 0 ? records[records.length - 1] : null };
        } catch (resolveError) {
            return { data: null, error: { message: 'Failed to fetch last record: ' + resolveError.message } };
        }
    }

    /**
     * Terminal method. Returns a single matching record.
     * If multiple records match, returns a warning with all matches so the caller decides.
     * If no records match, returns an error.
     * @param {object} conditions
     * @returns {Promise<{data: object, error: null} | {data: null, error: {message: string}} | {data: null, warning: {message: string, data: Array}}>}
     */
    async get(conditions) {
        try {
            const cloned = conditions ? this.filter(conditions) : this;
            const records = await cloned._resolve();
            if (records.length === 0) {
                return { data: null, error: { message: 'No record found matching the given query' } };
            }
            if (records.length > 1) {
                return { data: null, warning: { message: 'Multiple records found matching the given query', data: records } };
            }
            return { data: records[0] };
        } catch (resolveError) {
            return { data: null, error: { message: 'Failed to get record: ' + resolveError.message } };
        }
    }

    /**
     * Terminal method. Returns the count of matching records as a number.
     * @returns {Promise<{data: number, error: null} | {data: null, error: {message: string}}>}
     */
    async count() {
        try {
            const records = await this._resolve();
            return { data: records.length };
        } catch (resolveError) {
            return { data: null, error: { message: 'Failed to count records: ' + resolveError.message } };
        }
    }

    /**
     * Terminal method. Returns true if at least one matching record exists, false otherwise.
     * @returns {Promise<{data: boolean, error: null} | {data: null, error: {message: string}}>}
     */
    async exists() {
        try {
            const records = await this._resolve();
            return { data: records.length > 0 };
        } catch (resolveError) {
            return { data: null, error: { message: 'Failed to check existence: ' + resolveError.message } };
        }
    }

    /**
     * Terminal method. Deletes all matching records from the engine.
     * Returns the count of deleted records.
     * @returns {Promise<{data: number, error: null} | {data: null, error: {message: string}}>}
     */
    async delete() {
        try {
            const records = await this._resolve();
            let deletedCount = 0;
            for (const record of records) {
                const removed = await this._engine.remove(record.key);
                if (removed) {
                    deletedCount++;
                }
            }
            return { data: deletedCount };
        } catch (deleteError) {
            return { data: null, error: { message: 'Failed to delete records: ' + deleteError.message } };
        }
    }

    /**
     * Terminal method. Updates all matching records with the given changes.
     * Only fields present in the schema are updated. Unknown fields are ignored.
     * Returns the count of updated records.
     * @param {object} changes
     * @returns {Promise<{data: number, error: null} | {data: null, error: {message: string}}>}
     */
    async update(changes) {
        try {
            const records = await this._resolve();
            let updatedCount = 0;
            for (const record of records) {
                const updatedRecord = Object.assign({}, record);
                Object.keys(changes).forEach(function (field) {
                    if (field !== 'key' && this._schema.fields[field]) {
                        updatedRecord[field] = changes[field];
                    }
                }.bind(this));
                const replaced = await this._engine.replace(record.key, updatedRecord);
                if (replaced) {
                    updatedCount++;
                }
            }
            return { data: updatedCount };
        } catch (updateError) {
            return { data: null, error: { message: 'Failed to update records: ' + updateError.message } };
        }
    }

    /**
     * Terminal method. Returns records with only the specified fields present.
     * The silent key is always included regardless of the fields requested.
     * @param {...string} fields
     * @returns {Promise<{data: Array, error: null} | {data: null, error: {message: string}}>}
     */
    async values(...fields) {
        try {
            const records = await this._resolve();
            const projected = records.map(function (record) {
                const projectedRecord = { key: record.key };
                fields.forEach(function (field) {
                    if (record[field] !== undefined) {
                        projectedRecord[field] = record[field];
                    }
                });
                return projectedRecord;
            });
            return { data: projected };
        } catch (resolveError) {
            return { data: null, error: { message: 'Failed to fetch values: ' + resolveError.message } };
        }
    }

    /**
     * Terminal method. Returns a slice of the matching records.
     * Mirrors Python list slicing - slice(0, 10) returns the first 10 records.
     * @param {number} start
     * @param {number} end
     * @returns {Promise<{data: Array, error: null} | {data: null, error: {message: string}}>}
     */
    async slice(start, end) {
        try {
            const records = await this._resolve();
            return { data: records.slice(start, end) };
        } catch (resolveError) {
            return { data: null, error: { message: 'Failed to slice records: ' + resolveError.message } };
        }
    }
}

/**
 * DBInstance is what createDB returns on success.
 * It holds the engine, schema, and exposes the store method
 * and the objects QuerySet entry point.
 */
class DBInstance {

    /**
     * @param {BaseEngine} engine
     * @param {object} schema
     */
    constructor(engine, schema) {
        this._engine = engine;
        this._schema = schema;
        this.objects = new QuerySet(engine, schema);
    }

    /**
     * Generates a UUID v4 string to use as the silent key.
     * @returns {string}
     */
    _generateKey() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (character) {
            const randomValue = Math.random() * 16 | 0;
            const value = character === 'x' ? randomValue : (randomValue & 0x3 | 0x8);
            return value.toString(16);
        });
    }

    /**
     * Validates a single field value against its schema definition.
     * Returns an error message string if invalid, null if valid.
     * @param {string} fieldName
     * @param {*} value
     * @param {object} fieldDefinition
     * @returns {string|null}
     */
    _validateField(fieldName, value, fieldDefinition) {
        if (value === null || value === undefined) {
            return 'Field "' + fieldName + '" cannot be null or undefined';
        }

        const expectedType = fieldDefinition.type;

        if (expectedType === 'number') {
            if (typeof value !== 'number' || isNaN(value)) {
                return 'Field "' + fieldName + '" expects type "number", got "' + typeof value + '"';
            }
        } else if (expectedType === 'string') {
            if (typeof value !== 'string') {
                return 'Field "' + fieldName + '" expects type "string", got "' + typeof value + '"';
            }
        } else if (expectedType === 'boolean') {
            if (typeof value !== 'boolean') {
                return 'Field "' + fieldName + '" expects type "boolean", got "' + typeof value + '"';
            }
        } else if (expectedType === 'object:array') {
            if (!Array.isArray(value)) {
                return 'Field "' + fieldName + '" expects type "object:array", got "' + typeof value + '"';
            }
        } else if (expectedType === 'object:dict') {
            if (typeof value !== 'object' || Array.isArray(value) || value === null) {
                return 'Field "' + fieldName + '" expects type "object:dict", got "' + (Array.isArray(value) ? 'object:array' : typeof value) + '"';
            }
        }

        return null;
    }

    /**
     * Validates a full record against the schema.
     * Strips unknown fields, checks required fields, validates types.
     * Returns the clean validated record or an error message.
     * @param {object} record
     * @returns {{ cleanRecord: object, errorMessage: string|null }}
     */
    _validateRecord(record) {
        const cleanRecord = {};
        const fields = this._schema.fields;

        for (const fieldName of Object.keys(fields)) {
            const fieldDefinition = fields[fieldName];
            const value = record[fieldName];

            if (value === undefined || value === null) {
                if (fieldDefinition.default !== undefined) {
                    cleanRecord[fieldName] = fieldDefinition.default;
                } else {
                    return {
                        cleanRecord: null,
                        errorMessage: 'Field "' + fieldName + '" is required and has no default value'
                    };
                }
            } else {
                const validationError = this._validateField(fieldName, value, fieldDefinition);
                if (validationError) {
                    return { cleanRecord: null, errorMessage: validationError };
                }
                cleanRecord[fieldName] = value;
            }
        }

        return { cleanRecord: cleanRecord, errorMessage: null };
    }

    /**
     * Validates and stores a single record in the engine.
     * Assigns the silent key automatically before storing.
     * @param {object} record
     * @returns {Promise<{data: object, error: null} | {data: null, error: {message: string}}>}
     */
    async store(record) {
        try {
            const { cleanRecord, errorMessage } = this._validateRecord(record);

            if (errorMessage) {
                return { data: null, error: { message: errorMessage } };
            }

            cleanRecord.key = this._generateKey();

            const inserted = await this._engine.insert(cleanRecord);

            if (!inserted) {
                return { data: null, error: { message: 'Failed to store record in the database' } };
            }

            return { data: cleanRecord };
        } catch (storeError) {
            return { data: null, error: { message: 'Unexpected error while storing record: ' + storeError.message } };
        }
    }
}

/**
 * PookieDB is the main entry point for the browser database library.
 * It handles engine selection, fallback chain, and exposes createDB and showInfo.
 * Link this script on your page and use window.pookiedb to access it anywhere.
 */
class PookieDB {

    constructor() {
        this._version = '1.0.0';
        this._defaultEngine = 'indexeddb';
        this._markedCdnUrl = 'https://cdnjs.cloudflare.com/ajax/libs/marked/9.1.6/marked.min.js';
        this._guideUrl = 'https://raw.githubusercontent.com/GracePeterMutiibwa/pookie4web/main/guide.md';
        this._modalId = 'pookiedb-info-modal';
    }

    /**
     * Returns the correct engine instance based on the engine name string.
     * @param {string} engineName
     * @returns {BaseEngine}
     */
    _resolveEngine(engineName) {
        if (engineName === 'localstorage') { return new LocalStorageEngine(); }
        if (engineName === 'opfs') { return new OPFSEngine(); }
        if (engineName === 'wasmsqlite') { return new WASMSQLiteEngine(); }
        if (engineName === 'inmemory') { return new InMemoryEngine(); }
        return new IndexedDBEngine();
    }

    /**
     * Attempts to initialize the given engine.
     * If it fails, falls back to IndexedDB, then InMemory.
     * Returns the initialized engine and a message indicating what happened.
     * @param {string} engineName
     * @param {string} databaseName
     * @param {object} schema
     * @returns {Promise<{engine: BaseEngine|null, engineName: string|null, message: string}>}
     */
    async _initializeWithFallback(engineName, databaseName, schema) {
        const chosenEngine = this._resolveEngine(engineName);
        const chosenInitialized = await chosenEngine.initialize(databaseName, schema);

        if (chosenInitialized) {
            return {
                engine: chosenEngine,
                engineName: engineName,
                message: 'Up and ready'
            };
        }

        if (engineName !== 'indexeddb') {
            const indexedDbEngine = new IndexedDBEngine();
            const indexedDbInitialized = await indexedDbEngine.initialize(databaseName, schema);
            if (indexedDbInitialized) {
                return {
                    engine: indexedDbEngine,
                    engineName: 'indexeddb',
                    message: 'Switched to IndexedDB'
                };
            }
        }

        if (engineName !== 'inmemory') {
            const inMemoryEngine = new InMemoryEngine();
            const inMemoryInitialized = await inMemoryEngine.initialize(databaseName, schema);
            if (inMemoryInitialized) {
                return {
                    engine: inMemoryEngine,
                    engineName: 'inmemory',
                    message: 'Switched to InMemory'
                };
            }
        }

        return { engine: null, engineName: null, message: 'Failed to initialize any storage engine' };
    }

    /**
     * Validates the schema format passed to createDB.
     * Returns an error message string if invalid, null if valid.
     * @param {object} schema
     * @returns {string|null}
     */
    _validateSchema(schema) {
        if (!schema || typeof schema !== 'object') {
            return 'Schema must be an object';
        }
        if (!schema.fields || typeof schema.fields !== 'object') {
            return 'Schema must have a fields object';
        }

        const allowedTypes = ['number', 'string', 'boolean', 'object:array', 'object:dict'];

        for (const fieldName of Object.keys(schema.fields)) {
            if (fieldName === 'key') {
                return 'Field name "key" is reserved by PookieDB and cannot be used';
            }
            const fieldDefinition = schema.fields[fieldName];
            if (!fieldDefinition.type) {
                return 'Field "' + fieldName + '" is missing a type';
            }
            if (!allowedTypes.includes(fieldDefinition.type)) {
                return 'Field "' + fieldName + '" has an unknown type "' + fieldDefinition.type + '". Allowed types are: ' + allowedTypes.join(', ');
            }
        }

        return null;
    }

    /**
     * Creates a new database with the given name, schema, and engine.
     * Returns a state object and a DBInstance on success.
     * @param {string} databaseName
     * @param {object} schema
     * @param {string} engine
     * @returns {Promise<{state: object, instance: DBInstance|null}>}
     */
    async createDB(databaseName, schema, engine = 'indexeddb') {
        const schemaError = this._validateSchema(schema);
        if (schemaError) {
            return {
                state: { status: false, engine: null, message: schemaError },
                instance: null
            };
        }

        const { engine: initializedEngine, engineName, message } = await this._initializeWithFallback(
            engine,
            databaseName,
            schema
        );

        if (!initializedEngine) {
            return {
                state: { status: false, engine: null, message: message },
                instance: null
            };
        }

        const instance = new DBInstance(initializedEngine, schema);

        return {
            state: { status: true, engine: engineName, message: message },
            instance: instance
        };
    }

    /**
     * Injects a CDN script into the page if not already present.
     * Returns a promise that resolves to true on load, false on error.
     * @param {string} url
     * @param {string} dataAttribute
     * @returns {Promise<boolean>}
     */
    _injectScript(url, dataAttribute) {
        return new Promise(function (resolve) {
            if (document.querySelector('script[' + dataAttribute + ']')) {
                resolve(true);
                return;
            }
            const script = document.createElement('script');
            script.src = url;
            script.setAttribute(dataAttribute, 'true');
            script.addEventListener('load', function () { resolve(true); });
            script.addEventListener('error', function () { resolve(false); });
            document.head.appendChild(script);
        });
    }

    /**
     * Fetches the guide markdown from the raw GitHub URL.
     * Returns the markdown string or null if the fetch failed.
     * @returns {Promise<string|null>}
     */
    async _fetchGuide() {
        try {
            const response = await fetch(this._guideUrl);
            if (!response.ok) {
                return null;
            }
            return await response.text();
        } catch (fetchError) {
            return null;
        }
    }

    /**
 * Builds and injects the full page info modal into the document body.
 * Shows a spinner while marked.js and the guide are loading.
 * Renders the markdown content once both are ready.
 */
    async showInfo() {
        if (document.getElementById(this._modalId)) {
            document.getElementById(this._modalId).style.display = 'flex';
            return;
        }

        const modal = document.createElement('div');
        modal.id = this._modalId;
        modal.style.cssText = [
            'position: fixed',
            'inset: 0',
            'background: #ffffff',
            'z-index: 999999',
            'display: flex',
            'flex-direction: column',
            'font-family: IBM Plex Sans, sans-serif',
            'color: #111111',
            'overflow: hidden'
        ].join(';');

        const header = document.createElement('div');
        header.style.cssText = [
            'display: flex',
            'align-items: center',
            'justify-content: space-between',
            'padding: 1rem 2rem',
            'border-bottom: 1px solid #e0e0e0',
            'flex-shrink: 0'
        ].join(';');

        const title = document.createElement('span');
        title.textContent = 'PookieDB - Guide';
        title.style.cssText = 'font-size: 1rem; font-weight: 600; color: #111111;';

        const closeButton = document.createElement('button');
        closeButton.textContent = 'Close';
        closeButton.style.cssText = [
            'background: #ffffff',
            'color: #111111',
            'border: 1px solid #c0c0c0',
            'border-radius: 0.375rem',
            'padding: 0.375rem 1rem',
            'font-size: 0.875rem',
            'cursor: pointer',
            'font-family: IBM Plex Sans, sans-serif'
        ].join(';');

        closeButton.addEventListener('click', function () {
            modal.style.display = 'none';
        });

        header.appendChild(title);
        header.appendChild(closeButton);

        const content = document.createElement('div');
        content.style.cssText = [
            'flex: 1',
            'overflow-y: auto',
            'padding: 2rem',
            'max-width: 52rem',
            'width: 100%',
            'margin: 0 auto',
            'box-sizing: border-box'
        ].join(';');

        const spinner = document.createElement('div');
        spinner.style.cssText = [
            'display: flex',
            'align-items: center',
            'justify-content: center',
            'height: 100%',
            'font-size: 0.9375rem',
            'color: #888888'
        ].join(';');
        spinner.textContent = 'Loading guide...';

        content.appendChild(spinner);
        modal.appendChild(header);
        modal.appendChild(content);
        document.body.appendChild(modal);

        const [markedLoaded, , guideMarkdown] = await Promise.all([
            this._injectScript(this._markedCdnUrl, 'data-pookiedb-marked'),
            this._injectScript('https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js', 'data-pookiedb-hljs'),
            this._fetchGuide()
        ]);

        if (!document.querySelector('link[data-pookiedb-hljs-css]')) {
            const hljsCss = document.createElement('link');
            hljsCss.rel = 'stylesheet';
            hljsCss.href = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css';
            hljsCss.setAttribute('data-pookiedb-hljs-css', 'true');
            document.head.appendChild(hljsCss);
        }

        if (!markedLoaded || !guideMarkdown) {
            spinner.textContent = 'Failed to load guide. Check your internet connection.';
            return;
        }

        const styleTag = document.createElement('style');
        styleTag.textContent = `
        #pookiedb-info-modal h1,
        #pookiedb-info-modal h2,
        #pookiedb-info-modal h3 { color: #111111; font-weight: 600; margin-top: 2rem; margin-bottom: 0.75rem; line-height: 1.3; }
        #pookiedb-info-modal h1 { font-size: 1.75rem; }
        #pookiedb-info-modal h2 { font-size: 1.375rem; }
        #pookiedb-info-modal h3 { font-size: 1.125rem; }
        #pookiedb-info-modal p { color: #333333; line-height: 1.8; margin-bottom: 1rem; }
        #pookiedb-info-modal code { background: #f3f3f3; padding: 0.2rem 0.4rem; border-radius: 0.25rem; font-size: 0.875rem; font-family: IBM Plex Mono, monospace; color: #111111; }
        #pookiedb-info-modal pre { background: #f9f9f9; border: 1px solid #e0e0e0; border-radius: 0.5rem; padding: 1.25rem; overflow-x: auto; margin-bottom: 1.5rem; }
        #pookiedb-info-modal pre code { background: transparent; padding: 0; font-size: 0.875rem; color: #111111; }
        #pookiedb-info-modal ul, #pookiedb-info-modal ol { color: #333333; line-height: 1.8; margin-bottom: 1rem; padding-left: 1.5rem; }
        #pookiedb-info-modal li { margin-bottom: 0.25rem; }
        #pookiedb-info-modal hr { border: none; border-top: 1px solid #e0e0e0; margin: 2rem 0; }
        #pookiedb-info-modal a { color: #111111; text-decoration: underline; }
        #pookiedb-info-modal a:hover { color: #444444; }
        #pookiedb-info-modal strong { color: #111111; }
        #pookiedb-info-modal table { width: 100%; border-collapse: collapse; margin-bottom: 1.5rem; font-size: 0.9rem; }
        #pookiedb-info-modal th { background: #f3f3f3; color: #111111; font-weight: 600; padding: 0.625rem 0.875rem; text-align: left; border: 1px solid #e0e0e0; }
        #pookiedb-info-modal td { padding: 0.625rem 0.875rem; border: 1px solid #e0e0e0; color: #333333; }
        #pookiedb-info-modal tr:nth-child(even) td { background: #fafafa; }
    `;
        document.head.appendChild(styleTag);

        const renderer = new window.marked.Renderer();

        renderer.code = function (code, language) {
            const validLanguage = language && window.hljs.getLanguage(language) ? language : null;
            const highlighted = validLanguage
                ? window.hljs.highlight(code, { language: validLanguage }).value
                : window.hljs.highlightAuto(code).value;
            return '<pre><code class="hljs">' + highlighted + '</code></pre>';
        };

        window.marked.setOptions({ renderer: renderer });

        content.innerHTML = window.marked.parse(guideMarkdown);
    }

    /**
     * Returns a plain object describing PookieDB for programmatic use.
     * Pass show=true to also print it to the console.
     * @param {boolean} show
     * @returns {object}
     */
    info(show = false) {
        const infoObject = {
            version: this._version,
            engines: ['indexeddb', 'localstorage', 'opfs', 'wasmsqlite', 'inmemory'],
            defaultEngine: this._defaultEngine,
            fallbackChain: ['chosen engine', 'indexeddb', 'inmemory'],
            fieldTypes: ['number', 'string', 'boolean', 'object:array', 'object:dict'],
            reservedFields: ['key'],
            responseShape: {
                success: '{ data: <result> }',
                error: '{ data: null, error: { message: string } }',
                warning: '{ data: null, warning: { message: string, data: [] } }'
            },
            querysetMethods: {
                chaining: ['filter', 'exclude', 'order_by'],
                terminal: ['all', 'first', 'last', 'get', 'count', 'exists', 'delete', 'update', 'values', 'slice']
            }
        };
        if (show) {
            console.log(infoObject);
        }
        return infoObject;
    }
}

window.pookiedb = new PookieDB();
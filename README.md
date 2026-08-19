# PookieDB

A lightweight browser database library with a Django-inspired QuerySet API. One script tag, no build step, no backend required.

## Installation

**jsDelivr (recommended)**

```html
<script src="https://cdn.jsdelivr.net/gh/GracePeterMutiibwa/pookie4web@main/src/pookiedb.js"></script>
```

**Local**

```html
<script src="./src/pookiedb.js"></script>
```

## Quick Start

```javascript
const db = new PookieDB();

const { state, instance } = await db.createDB("mydb", {
  fields: {
    name: { type: "string" },
    score: { type: "number", default: 0 },
    active: { type: "boolean", default: true },
    tags: { type: "object:array", default: [] },
    meta: { type: "object:dict", default: {} },
  },
});

await instance.store({
  name: "Grace",
  score: 95,
  active: true,
  tags: ["js"],
  meta: {},
});

const { data } = await instance.objects.filter({ active: true }).all();
```

## Engines

| Engine       | Key            | Persistent | Notes                 |
| ------------ | -------------- | ---------- | --------------------- |
| IndexedDB    | `indexeddb`    | Yes        | Default fallback      |
| localStorage | `localstorage` | Yes        | 5MB limit             |
| OPFS         | `opfs`         | Yes        | Modern browsers only  |
| WASM SQLite  | `wasmsqlite`   | Yes        | Loads sql.js from CDN |
| In-Memory    | `inmemory`     | No         | Session only          |

```javascript
const { state, instance } = await db.createDB("mydb", schema, "localstorage");
```

If the chosen engine fails to initialize, PookieDB falls back to IndexedDB, then InMemory.

## Field Types

| Type           | Description            |
| -------------- | ---------------------- |
| `string`       | Any string value       |
| `number`       | Integers and floats    |
| `boolean`      | `true` or `false`      |
| `object:array` | Must be an array       |
| `object:dict`  | Must be a plain object |

Fields without a `default` are required on `store()`. The field name `key` is reserved.

## QuerySet API

**Chaining methods** -- return a new QuerySet, nothing executes yet:

```javascript
instance.objects.filter({ active: true });
instance.objects.exclude({ active: false });
instance.objects.order_by("score"); // ascending
instance.objects.order_by("-score"); // descending
```

**Terminal methods** -- execute the query and return a result:

```javascript
await instance.objects.all();
await instance.objects.first();
await instance.objects.last();
await instance.objects.count();
await instance.objects.exists();
await instance.objects.values("name", "score");
await instance.objects.slice(0, 10);
// delete all records
await instance.objects.delete();

// delete matched records
await instance.objects.filter({ active: true }).delete();
await instance.objects.filter({ name: "Grace" }).update({ score: 100 });
await instance.objects.get({ name: "Grace" });
```

## Response Shape

Every operation returns one of three shapes:

```javascript
// success
{ data: <result> }

// failure
{ data: null, error: { message: 'string' } }

// ambiguous (get() with multiple matches)
{ data: null, warning: { message: 'string', data: [] } }
```

## Console Helper

```javascript
pookiedb.showInfo();
```

Opens a full-page guide in the browser. No DevTools needed.

## License

MIT

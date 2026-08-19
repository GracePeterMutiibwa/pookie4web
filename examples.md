# PookieDB Examples

All examples assume PookieDB is linked on the page and a database has been initialized.

## Setup

```html
<script src="https://cdn.jsdelivr.net/gh/GracePeterMutiibwa/pookie4web@main/src/pookiedb.js"></script>
<script>
  var instance = null;

  async function setup() {
    var result = await pookiedb.createDB("mydb", {
      fields: {
        name: { type: "string" },
        score: { type: "number", default: 0 },
        passed: { type: "boolean", default: false },
        tags: { type: "object:array", default: [] },
        meta: { type: "object:dict", default: {} },
      },
    });

    if (!result.state.status) {
      console.error(result.state.message);
      return;
    }

    instance = result.instance;
  }

  setup();
</script>
```

---

## Storing a Single Record

```javascript
var result = await instance.store({
  name: "Grace",
  score: 95,
  passed: true,
  tags: ["js", "python"],
  meta: { level: "senior" },
});

if (result.error) {
  console.error(result.error.message);
} else {
  console.log(result.data);
  // { name: 'Grace', score: 95, passed: true, tags: [...], meta: {...}, key: 'uuid' }
}
```

---

## Storing Multiple Records

```javascript
var records = [
  {
    name: "Grace",
    score: 95,
    passed: true,
    tags: ["js"],
    meta: { level: "senior" },
  },
  {
    name: "Peter",
    score: 72,
    passed: true,
    tags: ["java"],
    meta: { level: "mid" },
  },
  {
    name: "Alice",
    score: 45,
    passed: false,
    tags: ["css"],
    meta: { level: "junior" },
  },
];

var results = await Promise.all(
  records.map(function (record) {
    return instance.store(record);
  }),
);
```

---

## Fetching All Records

```javascript
var result = await instance.objects.all();

if (result.error) {
  console.error(result.error.message);
} else {
  console.log(result.data); // array of all records
}
```

---

## Filtering Records

```javascript
// records where passed is true
var result = await instance.objects.filter({ passed: true }).all();

// chaining multiple filters
var result = await instance.objects
  .filter({ passed: true })
  .filter({ score: 95 })
  .all();
```

---

## Excluding Records

```javascript
// all records except those where passed is false
var result = await instance.objects.exclude({ passed: false }).all();
```

---

## Getting a Single Record

```javascript
var result = await instance.objects.get({ name: "Grace" });

if (result.error) {
  // no record found
  console.error(result.error.message);
} else if (result.warning) {
  // multiple records matched
  console.log(result.warning.data); // array of all matches
} else {
  console.log(result.data); // the single matched record
}
```

---

## First and Last

```javascript
// first record matching the filter
var result = await instance.objects.filter({ passed: true }).first();
console.log(result.data); // null if no match

// last record matching the filter
var result = await instance.objects.filter({ passed: true }).last();
console.log(result.data); // null if no match
```

---

## Ordering Records

```javascript
// ascending by score
var result = await instance.objects.order_by("score").all();

// descending by score
var result = await instance.objects.order_by("-score").all();

// filter and order combined
var result = await instance.objects
  .filter({ passed: true })
  .order_by("-score")
  .all();
```

---

## Counting Records

```javascript
// total count
var result = await instance.objects.count();
console.log(result.data); // number

// count with filter
var result = await instance.objects.filter({ passed: true }).count();
console.log(result.data); // number
```

---

## Checking Existence

```javascript
// check if any record matches
var result = await instance.objects.filter({ name: "Alice" }).exists();
console.log(result.data); // true or false
```

---

## Fetching Specific Fields

```javascript
// returns only name and score, key is always included
var result = await instance.objects.values("name", "score");
console.log(result.data);
// [{ key: 'uuid', name: 'Grace', score: 95 }, ...]
```

---

## Slicing Results

```javascript
// first two records
var result = await instance.objects.slice(0, 2);

// records 3 to 5
var result = await instance.objects.slice(2, 5);

// slice after ordering
var result = await instance.objects.order_by("-score").slice(0, 1);
// top scorer only
```

---

## Updating Records

```javascript
// update a single matched record
var result = await instance.objects
  .filter({ name: "Alice" })
  .update({ score: 80, passed: true });

if (result.error) {
  console.error(result.error.message);
} else {
  console.log(result.data); // number of records updated
}

// update all records matching a condition
var result = await instance.objects
  .filter({ passed: false })
  .update({ score: 0 });
```

---

## Deleting Specific Records

```javascript
// delete records matching a filter
var result = await instance.objects.filter({ name: "Peter" }).delete();

if (result.error) {
  console.error(result.error.message);
} else {
  console.log(result.data); // number of records deleted
}

// delete all failed records
var result = await instance.objects.filter({ passed: false }).delete();
```

---

## Deleting All Records

```javascript
var result = await instance.objects.delete();
console.log(result.data); // number of records deleted
```

---

## Choosing an Engine

```javascript
// IndexedDB (default)
var result = await pookiedb.createDB("mydb", schema, "indexeddb");

// localStorage
var result = await pookiedb.createDB("mydb", schema, "localstorage");

// OPFS
var result = await pookiedb.createDB("mydb", schema, "opfs");

// WASM SQLite
var result = await pookiedb.createDB("mydb", schema, "wasmsqlite");

// InMemory
var result = await pookiedb.createDB("mydb", schema, "inmemory");
```

---

## Checking Which Engine is Running

```javascript
var result = await pookiedb.createDB("mydb", schema, "opfs");
console.log(result.state.engine); // actual engine running
console.log(result.state.message); // 'Up and ready' or 'Switched to IndexedDB' etc
```

---

## Using Your Own Instance

```javascript
var db = new PookieDB();
var result = await db.createDB("mydb", schema);
var instance = result.instance;

await instance.store({
  name: "Grace",
  score: 95,
  passed: true,
  tags: [],
  meta: {},
});
```

---

## Error Handling Pattern

```javascript
var result = await instance.objects.filter({ passed: true }).all();

if (result.error) {
  // operation failed
  console.error(result.error.message);
} else {
  // use result.data
  console.log(result.data);
}
```

---

## Warning Handling Pattern

```javascript
var result = await instance.objects.get({ passed: true });

if (result.error) {
  console.error(result.error.message);
} else if (result.warning) {
  // multiple records matched get()
  // result.warning.data holds all matches
  var first = result.warning.data[0];
} else {
  console.log(result.data);
}
```

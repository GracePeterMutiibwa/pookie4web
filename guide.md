`state.message` tells you which engine is actually running and why it switched.

---

## Console Helper

Open the full guide at any time from the browser console:

```javascript
pookiedb.showInfo();
```

A full-page overlay renders the guide directly in the browser. No DevTools required.

For programmatic access to metadata:

```javascript
var info = pookiedb.info();
```

Pass `true` to also print it to the console:

```javascript
pookiedb.info(true);
```

---

## Using PookieDB Without a Backend

PookieDB lets you build data-driven features entirely in the browser. Forms, dashboards, lists, and search interfaces with no server required.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Feedback Form</title>
  </head>
  <body>
    <input id="feedback-input" type="text" placeholder="Your feedback" />
    <button id="submit-btn">Submit</button>
    <ul id="feedback-list"></ul>

    <script src="https://cdn.jsdelivr.net/gh/GracePeterMutiibwa/pookie4web@main/src/pookiedb.js"></script>
    <script>
      var instance = null;

      async function setup() {
        var db = new pookiedb.constructor();
        var result = await db.createDB("feedback", {
          fields: {
            text: { type: "string" },
            submitted_at: { type: "string" },
          },
        });

        if (!result.state.status) {
          document.body.textContent = "DB error: " + result.state.message;
          return;
        }

        instance = result.instance;
        loadFeedback();
      }

      async function loadFeedback() {
        var result = await instance.objects.order_by("-submitted_at").all();
        var list = document.getElementById("feedback-list");
        list.innerHTML = "";

        if (result.error || !result.data.length) {
          return;
        }

        result.data.forEach(function (item) {
          var li = document.createElement("li");
          li.textContent = item.text + " (" + item.submitted_at + ")";
          list.appendChild(li);
        });
      }

      document
        .getElementById("submit-btn")
        .addEventListener("click", async function () {
          var input = document.getElementById("feedback-input");
          if (!input.value.trim()) {
            return;
          }

          await instance.store({
            text: input.value.trim(),
            submitted_at: new Date().toISOString(),
          });

          input.value = "";
          loadFeedback();
        });

      setup();
    </script>
  </body>
</html>
```

When you are ready to add a backend, replace `instance.store()` with an API call. PookieDB gets out of the way.

---

## Full Worked Example

A complete HTML page covering every operation:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>PookieDB Full Example</title>
  </head>
  <body>
    <button id="btn-store">Store Records</button>
    <button id="btn-all">All</button>
    <button id="btn-filter">Filter Passed</button>
    <button id="btn-exclude">Exclude Failed</button>
    <button id="btn-get">Get Grace</button>
    <button id="btn-first">First Passed</button>
    <button id="btn-last">Last Passed</button>
    <button id="btn-count">Count</button>
    <button id="btn-exists">Alice Exists</button>
    <button id="btn-order">Order by Score</button>
    <button id="btn-values">Values</button>
    <button id="btn-slice">Slice 0-2</button>
    <button id="btn-update">Update Alice</button>
    <button id="btn-delete">Delete Peter</button>
    <button id="btn-clear">Clear All</button>
    <pre id="output">Click a button to see results.</pre>

    <script src="https://cdn.jsdelivr.net/gh/GracePeterMutiibwa/pookie4web@main/src/pookiedb.js"></script>
    <script>
      var instance = null;
      var output = document.getElementById("output");

      var RECORDS = [
        {
          name: "Grace",
          score: 95,
          passed: true,
          courses: ["CS101"],
          profile: { level: "senior" },
        },
        {
          name: "Peter",
          score: 72,
          passed: true,
          courses: ["CS102"],
          profile: { level: "mid" },
        },
        {
          name: "Alice",
          score: 45,
          passed: false,
          courses: ["CS101"],
          profile: { level: "junior" },
        },
      ];

      function show(result) {
        output.textContent = JSON.stringify(result, null, 2);
      }

      async function setup() {
        var db = new pookiedb.constructor();
        var result = await db.createDB("students", {
          fields: {
            name: { type: "string" },
            score: { type: "number", default: 0 },
            passed: { type: "boolean", default: false },
            courses: { type: "object:array", default: [] },
            profile: { type: "object:dict", default: {} },
          },
        });

        if (!result.state.status) {
          output.textContent = "DB error: " + result.state.message;
          return;
        }

        instance = result.instance;
        output.textContent = "Ready on " + result.state.engine;
      }

      document
        .getElementById("btn-store")
        .addEventListener("click", async function () {
          var results = await Promise.all(
            RECORDS.map(function (r) {
              return instance.store(r);
            }),
          );
          show(results);
        });

      document
        .getElementById("btn-all")
        .addEventListener("click", async function () {
          show(await instance.objects.all());
        });

      document
        .getElementById("btn-filter")
        .addEventListener("click", async function () {
          show(await instance.objects.filter({ passed: true }).all());
        });

      document
        .getElementById("btn-exclude")
        .addEventListener("click", async function () {
          show(await instance.objects.exclude({ passed: false }).all());
        });

      document
        .getElementById("btn-get")
        .addEventListener("click", async function () {
          show(await instance.objects.get({ name: "Grace" }));
        });

      document
        .getElementById("btn-first")
        .addEventListener("click", async function () {
          show(await instance.objects.filter({ passed: true }).first());
        });

      document
        .getElementById("btn-last")
        .addEventListener("click", async function () {
          show(await instance.objects.filter({ passed: true }).last());
        });

      document
        .getElementById("btn-count")
        .addEventListener("click", async function () {
          show(await instance.objects.count());
        });

      document
        .getElementById("btn-exists")
        .addEventListener("click", async function () {
          show(await instance.objects.filter({ name: "Alice" }).exists());
        });

      document
        .getElementById("btn-order")
        .addEventListener("click", async function () {
          show(await instance.objects.order_by("-score").all());
        });

      document
        .getElementById("btn-values")
        .addEventListener("click", async function () {
          show(await instance.objects.values("name", "score"));
        });

      document
        .getElementById("btn-slice")
        .addEventListener("click", async function () {
          show(await instance.objects.slice(0, 2));
        });

      document
        .getElementById("btn-update")
        .addEventListener("click", async function () {
          show(
            await instance.objects
              .filter({ name: "Alice" })
              .update({ score: 80, passed: true }),
          );
        });

      document
        .getElementById("btn-delete")
        .addEventListener("click", async function () {
          show(await instance.objects.filter({ name: "Peter" }).delete());
        });

      document
        .getElementById("btn-clear")
        .addEventListener("click", async function () {
          show(await instance.objects.delete());
        });

      setup();
    </script>
  </body>
</html>
```

---

PookieDB source code and issue tracker: [github.com/GracePeterMutiibwa/pookie4web](https://github.com/GracePeterMutiibwa/pookie4web)

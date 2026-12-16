# Goal

Given a set of objects, find the best way to fill a set of buckets with target
attribute requirements.

An object in a bucket can contribute to zero or more requirements.

Attribute requirements can be absolute or fuzzy.
Absolute requirements cannot be violated.
e.g., To be in this bucket, the object must be striped.

Fuzzy requirements are goals that we want to reach, but missing the goal by a
small amount is acceptable.
e.g., Consider a 15-object bucket with 50% striped and 50% spotted:
you cannot achieve a perfect split on an odd number, but we want as close to
50-50 as possible without picking _which_ side is favored.

# Example

```
buckets = [
    Bucket{ id=b1, n=10, reqs=[blue, striped] },
    Bucket{ id=b2, n=20, reqs=[spotted] },
]

objs = [
    Obj{ id=p1, attrs=[blue, striped] },
    Obj{ id=p2, attrs=[red, spotted] },
    Obj{ id=p3, attrs=[blue, spotted] },
    ...
]

=>

fit = [
    (b1, p1),
    (b2, p2),
    ...
]
```

# Dev

```
$ npm run build-ui:app
$ cp dist/app.js ~/path/to/static/site/js/app.js
```

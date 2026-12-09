# Goal

Given a set of people, find the best way to fill a set of buckets with target
demographic requirements.

A person in a bucket can contribute to zero or more demographic requirements.

Demographic requirements can be absolute or fuzzy.
Absolute requirements cannot be violated.
e.g., To be in this bucket, you must live in New England.
Fuzzy requirements are goals that we want to reach, but missing the goal by a
small amount is acceptable.
e.g., Consider a 15-person bucket with 50% West coasters and 50% East coasters:
you cannot achieve a perfect split on an odd number, but we want as close to
50-50 as possible without picking _which_ side is favored.

# Example

```
buckets = [
    Bucket{ id=b1, n=10, reqs=[young, west_coast] },
    Bucket{ id=b2, n=20, reqs=[east_coast] },
]

people = [
    Person{ id=p1, attrs=[young, west_coast] },
    Person{ id=p2, attrs=[old, east_coast] },
    Person{ id=p3, attrs=[young, south] },
    ...
]

=>

fit = [
    (b1, p1),
    (b2, p2),
    ...
]
```

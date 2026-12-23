---
title: Grouping and aggregating data in AQL
menuTitle: Grouping
weight: 30
description: >-
  You can group data by arbitrary criteria with AQL's `COLLECT` operation,
  with optional aggregation during grouping or using post-aggregation
---
To group results by arbitrary criteria, AQL provides the `COLLECT` keyword.
`COLLECT` will perform a grouping, but no aggregation. Aggregation can still be
added in the query if required.

## Ensuring uniqueness

`COLLECT` can be used to make a result set unique.

```aql
---
name: groupingUnique
description: |
  Return each distinct `age` attribute value only once:
dataset: usersOrdersDataset
---
FOR u IN users
    COLLECT age = u.age
    RETURN age
```

This is grouping without tracking the group values, but just the group criterion (*age*) value.

Grouping can also be done on multiple levels using `COLLECT`.

```aql
---
name: groupingMultipleLevels
description: |
  Return each distinct combination of `active` and `age` attribute values:
dataset: usersOrdersDataset
---
FOR u IN users
    COLLECT active = u.active, age = u.age
    RETURN { active, age }
```

Alternatively `RETURN DISTINCT` can be used to make a result set unique.
`RETURN DISTINCT` supports a single criterion only.

```aql
---
name: groupingDistinct
description: |
  Return each distinct `age` attribute value only once using `RETURN DISTINCT`:
dataset: usersOrdersDataset
---
FOR u IN users
    RETURN DISTINCT u.age
```

`RETURN DISTINCT` does not change the order of results. For above query that
means the order is undefined because no particular order is guaranteed when
iterating over a collection without explicit `SORT` operation.

## Fetching group values

```aql
---
name: groupingGroupValues
description: |
  Group the active users by age and return the names of the users with the five
  highest ages:
dataset: usersOrdersDataset
---
FOR u IN users
    FILTER u.active == true
    COLLECT age = u.age INTO usersByAge
    SORT age DESC LIMIT 0, 5
    RETURN {
        age,
        users: usersByAge[*].u.firstName
    }
```

The query will put all users together by their *age* attribute. There will be one
result document per distinct *age* value (let aside the `LIMIT`). For each group,
we have access to the matching document via the *usersByAge* variable introduced in
the `COLLECT` statement.

## Variable Expansion

The *usersByAge* variable contains the full documents found, and as we're only
interested in user names, we'll use the expansion operator `[*]` to extract just the
*firstName* attribute of all user documents in each group:

```aql
usersByAge[*].u.firstName
```

The `[*]` expansion operator is just a handy short-cut. We could also write
a subquery:

```aql
( FOR temp IN usersByAge RETURN temp.u.firstName )
```

## Grouping by multiple criteria

To group by multiple criteria, we'll use multiple arguments in the `COLLECT` clause.

```aql
---
name: groupingMultipleCriteria
description: |
  Group the active users by `ageGroup` (a value derived from the `age`
  attribute) and then by `gender`:
dataset: usersOrdersDataset
---
FOR u IN users
    FILTER u.active == true
    COLLECT ageGroup = FLOOR(u.age / 5) * 5,
            gender = u.gender INTO group
    SORT ageGroup DESC, gender
    RETURN {
        ageGroup,
        gender
    }
```

## Counting group values

If the goal is to count the number of values in each group, AQL provides the special
*COLLECT WITH COUNT INTO* syntax. This is a simple variant for grouping with an additional
group length calculation.

```aql
---
name: groupingCount
description: |
  Count the active users for each combination of age group and gender:
dataset: usersOrdersDataset
---
FOR u IN users
    FILTER u.active == true
    COLLECT ageGroup = FLOOR(u.age / 5) * 5,
            gender = u.gender WITH COUNT INTO numUsers
    SORT ageGroup DESC, gender
    RETURN {
        ageGroup,
        gender,
        numUsers
    }
```

## Aggregation

Adding further aggregation is also simple in AQL by using an `AGGREGATE` clause
in the `COLLECT`.

```aql
---
name: groupingAggregate
description: |
  Determine the minimum and maximum age for each group in addition to the number
  of users:
dataset: usersOrdersDataset
---
FOR u IN users
    FILTER u.active == true
    COLLECT ageGroup = FLOOR(u.age / 5) * 5,
            gender = u.gender
    AGGREGATE numUsers = LENGTH(1),
              minAge = MIN(u.age),
              maxAge = MAX(u.age)
    SORT ageGroup DESC, gender
    RETURN {
        ageGroup,
        gender,
        numUsers,
        minAge,
        maxAge
    }
```

We have used the aggregate functions *LENGTH* here (it returns the length of an array).
This is the equivalent to SQL's `SELECT g, COUNT(*) FROM ... GROUP BY g`. In addition to
`LENGTH`, AQL also provides `MAX`, `MIN`, `SUM` and `AVERAGE`, `VARIANCE_POPULATION`,
`VARIANCE_SAMPLE`, `STDDEV_POPULATION`, `STDDEV_SAMPLE`, `UNIQUE`, `SORTED_UNIQUE` and
`COUNT_UNIQUE` as basic aggregation functions.

In AQL all aggregation functions can be run on arrays only. If an aggregation function
is run on anything that is not an array, a warning will be produced and the result will
be `null`.

Using an `AGGREGATE` clause will ensure the aggregation is run while the groups are built
in the collect operation. This is normally more efficient than collecting all group values
for all groups and then doing a post-aggregation.

## Post-aggregation

Aggregation can also be performed after a `COLLECT` operation using other AQL constructs,
though performance-wise this is often inferior to using `COLLECT` with `AGGREGATE`.

The same query as before can be turned into a post-aggregation query. Note
that this query will build and pass on all group values for all groups inside the variable
*g*, and perform the aggregation at the latest possible stage.

```aql
---
name: groupingPostAggregation
description: |
  Collect the group values in the variable `g` and perform the calculations
  afterwards in the `RETURN` operation:
dataset: usersOrdersDataset
---
FOR u IN users
    FILTER u.active == true
    COLLECT ageGroup = FLOOR(u.age / 5) * 5,
            gender = u.gender INTO g
    SORT ageGroup DESC, gender
    RETURN {
        ageGroup,
        gender,
        numUsers: LENGTH(g[*]),
        minAge: MIN(g[*].u.age),
        maxAge: MAX(g[*].u.age)
    }
```

This is in contrast to the previous query that used an `AGGREGATE` clause to perform
the aggregation during the collect operation, at the earliest possible stage.

## Post-filtering aggregated data

To filter the results of a grouping or aggregation operation (i.e. something
similar to *HAVING* in SQL), simply add another `FILTER` clause after the `COLLECT`
statement.

```aql
---
name: groupingPostFiltering
description: |
  Get the three age groups with the most active users, only considering age
  groups with at least three users:
dataset: usersOrdersDataset
---
FOR u IN users
    FILTER u.active == true
    COLLECT ageGroup = FLOOR(u.age / 5) * 5 INTO group
    LET numUsers = LENGTH(group)
    FILTER numUsers > 2 /* group must contain at least 3 users in order to qualify */
    SORT numUsers DESC
    LIMIT 0, 3
    RETURN {
        "ageGroup": ageGroup,
        "numUsers": numUsers,
        "users": group[*].u.firstName
    }
```

To increase readability, the repeated expression *LENGTH(group)* was put into a variable
*numUsers*. The `FILTER` on *numUsers* is the equivalent an SQL *HAVING* clause.

## Aggregating data in local time

If you store datetimes in UTC in your collections and need to group data for
each day in your local timezone, you can use `DATE_UTCTOLOCAL()` and
`DATE_TRUNC()` to adjust for that.

Note: In the timezone `Europe/Berlin` daylight saving activated on 2020-03-29,
thus 2020-01-31T**23**:00:00Z is 2020-02-01 midnight in Germany and
2020-03-31T**22**:00:00Z is 2020-04-01 midnight in Germany.

```aql
---
name: aqlDateGroupingLocalTime_1
description: |
  Group activities by day in the `Europe/Berlin` timezone, and calculate the
  total hours and the revenue of each day:
bindVars: 
  {
    "activities": [
      {"startDate": "2020-01-31T23:00:00Z", "endDate": "2020-02-01T03:00:00Z", "duration": 4, "rate": 250},
      {"startDate": "2020-02-01T09:00:00Z", "endDate": "2020-02-01T17:00:00Z", "duration": 8, "rate": 250},
      {"startDate": "2020-03-31T21:00:00Z", "endDate": "2020-03-31T22:00:00Z", "duration": 1, "rate": 250},
      {"startDate": "2020-03-31T22:00:00Z", "endDate": "2020-04-01T03:00:00Z", "duration": 5, "rate": 250},
      {"startDate": "2020-04-01T13:00:00Z", "endDate": "2020-04-01T16:00:00Z", "duration": 3, "rate": 250}
    ]
  }
---
FOR a IN @activities
COLLECT
  day = DATE_TRUNC(DATE_UTCTOLOCAL(a.startDate, 'Europe/Berlin'), 'day')
AGGREGATE
  hours = SUM(a.duration),
  revenue = SUM(a.duration * a.rate)
SORT day ASC
RETURN {
  day,
  hours,
  revenue
}
```

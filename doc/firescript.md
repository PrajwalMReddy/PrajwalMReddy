# Linked widget fields and FireScript

A few widget fields in a note can take their value from other widgets in the same note instead
of being typed in: a progress bar that follows a checklist, a status that turns to Done when the
work is finished, a widget that goes red when a deadline is close, a chart drawn from a table.

The value is written as a small **expression** in **FireScript**, the notes' own language. This
page describes the whole language, what each widget offers and accepts, and the errors you can
see.

Code: `src/components/admin/notes/fireScript.js` (the language),
`src/components/admin/notes/noteLinks.js` (what widgets offer and accept),
`src/components/admin/notes/NoteLinkEditor.js` (the editor).
`npm test` runs `scripts/test-firescript.mjs`, which runs every example on this page and checks
the tables below against the code.

## Overview

- **Same note only.** An expression can read the widgets of the note it is in, and nothing else.
- **Pure.** Working out an expression never changes anything: not the widgets it reads, not the
  note, not the field that owns it. There is no assignment and no way to write.
- **Live.** Linked values are worked out whenever the note is drawn: in the editor, on the
  dashboard's pinned note, in downloaded PDFs, and in the note's Markdown (which search and the
  MCP connector read). The Markdown is written when the note is saved, so a value that depends on
  the time (days left) is as of that save there.
- **Never written back.** The field keeps the value it had before it was linked. When you remove
  a link (Unlink), the field keeps the last value the link gave it.
- **Errors are shown, not hidden.** A link that can't be worked out shows its error in the field
  (for example "Source missing"), never a silent 0. Read-only views show the same message.

### Using it

Every widget with linkable fields has one link button, under its colour dot; it shows when you
hover over or focus the widget, and stays once a field is linked. It opens the link editor at the
first linked field (or the widget's main field). When a widget has more than one linkable field
(say a status's state and its colour), the editor's header switches between them; a dot marks
the linked ones, and switching keeps what you wrote for the field you leave. References `{…}`,
outputs and built-in names are suggested as you type (↑ ↓ to choose, Enter or Tab to accept).
For a status or colour, the values it accepts are listed under the box. The result, or the error
with its place underlined, shows below.

Enter or clicking away links the field (Shift+Enter starts a new line); Escape cancels. The widget's link button is its only link
icon: a linked field shows its value as usual, with the expression on hover, and a linked colour
dot can't be clicked to change colour.
Opening the editor briefly outlines the widgets the link reads.

**Definitions** in the note's Options bar opens the note's definitions: names, functions and
structs every linked field of the note can use ([Note definitions](#note-definitions)). They are
checked as you type, with each name's type listed below, and kept with the note.

## Syntax

A FireScript formula is one expression that gives one value. Functions are values, `let` names
things, every expression has a type worked out before it runs, and nothing changes anything:
working a formula out only reads. [Design choices](#design-choices) explains why the language
is the way it is.

### Literals

| Kind | Examples |
|---|---|
| number | `3`, `2.5`, `2.`, `1_000`, `1e3`, `2.5e-3`, `0x1F`, `0o17`, `0b101` |
| string | `"Done"`, `"say \"hi\""`, `"a\tb"` (escapes `\\ \" \n \t` and more; curly quotes “ ” work too) |
| f-string | `f"Week {n} of {total}"` (text with values in it; see [f-strings](#f-strings)) |
| bool | `true`, `false` |
| unit | `()` |
| list | `[1, 2, 3]`, `[]`, `["a", "b"]` (items separated by `,`, a last `,` allowed) |
| tuple | `(1, "a")`, `(1, 2, 3)` (two or more values of any types, separated by `,` in `(...)`; a list of tuples keeps their brackets: `[(1, "a"), (2, "b")]`) |
| date | `today ()`, `date "2026-12-25"`, `date 2026 12 25` |

A `#` starts a comment, which runs to the end of the line. A name is letters, digits and `_`, not
starting with a digit; `_` alone binds nothing. By convention, which nothing checks, values and
functions are snake_case (`total`, `days_left`), types (enums and unions) CamelCase (`Priority`,
`Scalar`) and enum constants in capitals (`HIGH`, `IN_PROGRESS`); every built-in is snake_case
(`days_between`, `random_int`). The keywords `if`, `then`, `else`, `let`, `rec`, `in`, `fun`,
`true`, `false`, `struct`, `match` and `with` can't be names, and neither can a built-in's: `let
sum = 3` and `fun day -> …` are errors, so a built-in means the same in every formula. A saved
formula that used one as its own name has it renamed (`day` becomes `the_day`). An output after a widget reference is not a
name and keeps the widget's own spelling (`{Hours}.B3`).

```expr
1_000 + 1e3                  → 2000
0x10 + 2.                    → 18
2 + 3  # hours               → 5
let days_left = 3 in days_left * 2   → 6
let Total = 3 in Total      → 3
```

### Widget references

`{Title}.output` reads one value from a widget, named by its title: `{Chapters}.progress.percent`.
Titles are matched without regard to case or extra spaces. A widget without a title, or whose
title is shared with another widget, is written by its id: `{#todo-1765480000000-abcde}`; the
editor offers these for you. Links are saved by id, so renaming a widget never breaks them.

A table offers each column by its header. A header that is not a single word is written in
quotes: `{Hours}."Hours spent"`.

### Operators, tightest first

The operators are Python's, with Python's precedence, plus `&&` `||` for and/or. `+` joins
(concatenates) two strings or two lists, so `xs + [3]` adds an item to a list. Operators higher
in the table bind tighter:

| Operators | Associativity | Notes |
|---|---|---|
| `xs[i]`, `s[i]`, `{…}.output` | – | positions and references |
| `f x y` | left | application: a function and the values after it |
| `**` | right | power; binds tighter than a minus on its left (`-2 ** 2` is -4) and takes one on its right (`2 ** -1`) |
| `-x`, `!x` | – | negation of a number, not of a bool |
| `*` `/` `//` `%` | left | `/` divides exactly, `//` divides and rounds down, `%` is the remainder (with the sign of the divisor, as in Python) |
| `+` `-` | left | `+` adds numbers, and joins two strings or two lists |
| `==` `!=` `<` `<=` `>` `>=` | left | compare two values of one type |
| `&&` | right | and |
| `\|\|` | right | or |
| `if`, `let … in`, `fun … ->`, `match … with` | – | reach as far right as they can |

`=` only names things (`let x = 1 in …`); equality is `==`. `!` is not: `!a && b` is `(!a) && b`,
and `!(a > b)` needs its brackets. An `if`, `let` or `fun` can be the last
operand of an operator: `1 + if c then 2 else 3`.

```expr
1 + 2 * 3                    → 7
(1 + 2) * 3                  → 9
10 - 4 - 3                   → 3
2 * 3 / 4                    → 1.5
2 ** 3 ** 2                  → 512
-2 ** 2                      → -4
(-2) ** 2                    → 4
2 ** -1                      → 0.5
7 // 2                       → 3
-7 // 2                      → -4
17 % 5                       → 2
-1 % 7                       → 6
2 + 10 % 4                   → 4
-2 * -3                      → 6
2.5 * 2.                     → 5
[1, 2] + [3, 4]              → [1, 2, 3, 4]
[1, 2] + [3]                 → [1, 2, 3]
"ab" + "cd"                  → "abcd"
"Week " + string 3           → "Week 3"
"a" + 1                      → error: typeMismatch
1 < 2 && 2 < 3               → true
!(1 > 2) || false            → true
!1 > 2                       → error: typeMismatch
1 + if true then 2 else 3    → 3
```

`&&` and `||` stop early: the right side is not worked out when the left side decides.

An operator in brackets is a function of two values: `(+)`, `(*)`, `(//)`, `(==)`.

```expr
reduce (+) 0 [1, 2, 3]               → 6
reduce (*) 1 [2, 3, 4]               → 24
map ((-) 10) [1, 2]                  → [9, 8]
```

### Comparisons

`==` and `!=` ask whether two values of the same type are equal; they work on every type, functions
included (see below). `<`, `<=`, `>` and `>=` order two values of the same type, any type but
functions, by structure: numbers and dates by size (earlier is smaller), text
Character by character (so `"Done"` and `"done"` differ, and capitals come before small
letters), `false` before `true`, tuples item by item from left to right, and lists item by item, a shorter list first when one is the
start of the other.

```expr
3 >= 3                       → true
"Done" == "done"             → false
"apple" < "banana"           → true
(1, "b") < (2, "a")          → true
(1, "a") == (1, "a")         → true
[1, 2] == [1, 2]             → true
[1, 2] < [1, 3]              → true
[1] < [1, 0]                 → true
false < true                 → true
1 < 2 == true                → true
```

For functions, `==` is true for the same built-in or the same operator in brackets (given the same
values so far), and otherwise only for the very same function, so two functions written the same
way are still different.

```expr
[1, 2] == [1, 2]                       → true
abs == abs                             → true
abs != sqrt                            → true
let f x = x in f == f                  → true
(fun x -> x) == (fun x -> x)           → false
1 == "a"                               → error: typeMismatch
```

### Positions

`xs[i]` is the item of a list at position `i`, and `s[i]` the character of a string there,
counting from 0; a negative position counts from the end, as in Python, so `xs[-1]` is the last
item. The `[` must touch what comes before it: `xs[0]` is a position, while `f [0]`,
with a space, passes the list `[0]` to `f`. A position must be a whole number
inside the list or string; any other has no value. For a part, use `slice`.

```expr
[10, 20, 30][0]                       → 10
[10, 20, 30][2]                       → 30
[[1, 2], [3, 4]][1][0]               → 3
"Week"[0]                             → "W"
{Hours}.Day[1]                        → "Tue"
(sort (numbers {Hours}.Hours))[0]     → 1
map (fun row -> row[1]) [[1, 2], [3, 4]]  → [2, 4]
[10, 20][2]                           → error: noValue
[10, 20, 30][-1]                      → 30
[10, 20][-3]                          → error: noValue
[10, 20][0.5]                         → error: invalidValue
5[0]                                  → error: typeMismatch
```

```expr
slice [10, 20, 30, 40, 50] 1 3         → [20, 30]
slice [10, 20, 30, 40, 50] (-2)        → [40, 50]
slice "Chapter 4" 0 7                  → "Chapter"
slice {Hours}.Day 1                    → ["Tue", "Wed", "Thu"]
reverse [10, 20, 30]                   → [30, 20, 10]
```

### if

```expr
if 5 > 3 then "big" else "small"     → "big"
if 2 > 3 then 1 else 0               → 0
```

The condition must be a bool, both branches have the same type, and the else part is always
needed.

### match

`match value with | pattern -> result | …` gives the result of the first case whose pattern fits
the value. The first `|` may be left out, and the cases may go on lines of their own. A pattern is:

- a value it must equal: `0`, `-1`, `"Done"`, `true`;
- `_`, which fits anything, or a name, which fits anything and names it;
- an enum's constant: `Priority.HIGH`;
- a tuple or a struct of patterns: `(0, _)`, `(done = true)`;
- a list: `[]` for an empty one, `[a, b]` for exactly two items, `[first, *rest]` for at least one,
  the rest named as a list, as in Python.

A case may have a test after `if`, and it fits only when the test is true too. Every result has
one type, and every pattern takes the value's type. A value no case fits is a `noMatch` error, so
a last case `| _ -> …` is usual. A `match` inside a case's result takes the cases after it: put it
in brackets.

```expr
match 2 with | 1 -> "one" | 2 -> "two" | _ -> "many"                         → "two"
match {Pages}.value with | 0 -> "not started" | n if n >= 300 -> "done" | n -> f"{n} pages"   → "120 pages"
match [3, 1, 2] with | [] -> 0 | [first, *rest] -> first + length rest       → 5
match (1, "a") with | (0, _) -> "none" | (n, s) -> f"{n} {s}"                 → "1 a"
match {Chapters}.progress with | (done = 0) -> "start" | p -> f"{p.done} done"   → "3 done"
let rec total xs = match xs with | [] -> 0 | [x, *rest] -> x + total rest in total [1, 2, 3]   → 6
match 5 with | 1 -> "one"                                                    → error: noMatch
match 5 with | "five" -> 1 | _ -> 0                                         → error: typeMismatch
```

### let

`let name = value in body` gives a value a name, visible only in the body. Each `let` names one
thing; nest them for more (`let a = 1 in let b = a + 1 in …`), and a later one can use an earlier
one. A plain `let` is not recursive: a name can't be used in its own value. `let _ = …` works the
value out and names nothing. Tuples and structs can be unpacked directly: `let (a, b) = p in …`,
`let (done = d) = s in …`.

```expr
let x = 4 in x * x                         → 16
let a = 2 in let b = 10 in a + b           → 12
let (a, b) = (2, "ok") in f"{b}: {a}"     → "ok: 2"
let (x, (y, _)) = (1, (2, 3)) in x + y     → 3
let a = 2 in let b = a * 10 in a + b       → 22
let a = 1 and b = 2 in a                   → error: syntax
let x = 1 in let x = 5 in x                → 5
```

### Functions

Functions are values like any other.

**Writing one.** `fun x -> body` is a function of `x`; `fun x y -> body` takes two values,
`fun () -> body` takes `()`, `fun _ -> body` takes anything and ignores it, `fun (a, b) -> body`
unpacks a tuple and `fun (city = c) -> body` a struct's field. `let f x y = body in …` names one: it is short for `let f = fun x y -> body in …`.

**Applying one.** A function is applied by writing the values after it, separated by spaces:
`f x y`. Application binds tighter than any operator, so `f x + 1` is `(f x) + 1`; put an
argument that is itself worked out in brackets: `f (x + 1)`, `fact (n - 1)`, `abs (-4)`
(`abs -4` is `abs - 4`). `f ()` gives a function `()`.

```expr
let double x = x * 2 in double 21                     → 42
(fun x y -> x - y) 10 3                               → 7
map (fun x -> x * 10) [1, 2, 3]                       → [10, 20, 30]
let double x = x * 2 in map double [1, 2, 3]          → [2, 4, 6]
map abs [1, -2]                                       → [1, 2]
round 3.14159 2                                       → 3.14
length "Week" + 1                                     → 5
let k () = 7 in k ()                                  → 7
(fun _ -> 1) "anything"                               → 1
abs -4                                                → error: typeMismatch
```

**Functions are values**: they can be named, passed to other functions, kept in a list, returned
from `if` or from another function, and applied wherever they stand.

```expr
let twice f x = f (f x) in twice (fun x -> x * 3) 2              → 18
let compose f g = fun x -> f (g x) in compose sqrt abs (-16)     → 4
[floor, ceil][1] 2.5                                            → 3
(if 2 > 1 then floor else ceil) 2.5                              → 2
```

**Partial application.** A function given fewer values than it takes gives back a
function that waits for the rest: `add 1` is a function that adds 1, and `fun a b -> …` is the
same as `fun a -> fun b -> …`. Built-ins work the same way: `map abs` waits for the list.

```expr
let add a b = a + b in add 1 2                        → 3
let add a = fun b -> a + b in add 1 2                 → 3
let add a b = a + b in map (add 10) [1, 2]            → [11, 12]
let tens = map (fun x -> x * 10) in tens [1, 2]       → [10, 20]
let f x = x in f 1 2                                  → error: wrongArgs
```

**Recursion.** `let rec` names a function that can call itself. Its value must be a function.

```expr
let rec fact n = if n <= 1 then 1 else n * fact (n - 1) in fact 5                            → 120
let rec fib n = if n < 2 then n else fib (n - 1) + fib (n - 2) in fib 15                      → 610
let rec sum_to n = if n == 0 then 0 else n + sum_to (n - 1) in sum_to 10                      → 55
let f n = if n == 0 then 0 else f (n - 1) in f 3                                             → error: unknownName
let rec x = 1 in x                                                                           → error: syntax
let rec loop n = loop (n + 1) in loop 0                                                      → error: stepLimit
```

A field shows a value, so an expression whose answer is a function (or a list holding one) is a
type mismatch; so is writing a function out as text or ordering functions with `<`.

```expr
fun x -> x                                → error: typeMismatch
[abs, sqrt]                               → error: typeMismatch
f"f is {abs}"                             → error: typeMismatch
abs < abs                                 → error: typeMismatch
5 1                                       → error: notCallable
```

### Structs

A struct holds named values, its fields: `(name = "Ada", age = 36)`. It is written like a tuple
with each value named, each field once, in any order. `s.field` reads a field. Structs never
change, as nothing in FireScript does: for a struct with a changed value, build a new one from the
old one's fields. A pattern `(field = p, …)` unpacks the fields it names, in a `let` or a `fun`,
and ignores the rest. Many widget outputs are structs: `{Chapters}.progress.done`.

```expr
(name = "Ada", age = 36)                               → (name = "Ada", age = 36)
(name = "Ada", age = 36).age + 1                       → 37
let p = (name = "Ada", age = 36) in (name = p.name, age = p.age + 1)   → (name = "Ada", age = 37)
let (age = a) = (name = "Ada", age = 36) in a * 2      → 72
(a = 1, b = 2) == (b = 2, a = 1)                       → true
{Chapters}.progress                                    → Progress (done = 3, total = 5, percent = 60)
{Chapters}.progress.total - {Chapters}.progress.done   → 2
map (fun card -> card.front) {Words}.pairs             → ["a", "c", "e"]
(a = 1).b                                              → error: unknownField
(a = 1, a = 2)                                         → error: syntax
let p = (a = 1) in (p with a = 2)                      → error: syntax
[(a = 1), (a = 1, b = 2)]                              → error: unknownField
```

A struct's type lists its fields: `(name : string, age : number)`. Two structs have the same type
when they have the same fields with the same types, whatever their order, so every struct in a
list has the same fields. A function that reads a field takes any struct that has it:
`fun r -> r.city` has type `(city : 'a, ..) -> 'a`, where `..` stands for any other fields.

```expr
let city r = r.city in [city (city = "Pune"), city (city = "Goa", pin = 403001)]   → ["Pune", "Goa"]
let city r = r.city in city (town = "Pune")                                       → error: unknownField
```

### f-strings

An f-string is text with values in it, as in Python: `f"Week {n} of {total}"`. Each `{…}` holds
any expression, and its value is written into the text the way `string` writes it, so numbers,
dates, lists and structs all go in without `string`. Its type is `string`. It is how strings are
built from values; `+` joins two strings.

- `{{` and `}}` write a brace: `f"{{x}}"` is `"{x}"`.
- A widget reference inside braces needs a space before it, as `{{` writes a brace:
  `f"{ {Pages}.value } pages"`.
- The `f` touches the quote. `f "x"`, with a space, applies a function named `f` to `"x"`.
- An f-string can go inside another one's braces, and the usual escapes (`\n`, `\"`) work.

```expr
f"Week {3} of {52}"                                    → "Week 3 of 52"
f"{ {Pages}.value } pages read"                        → "120 pages read"
f"{ {Chapters}.progress.done } of { {Chapters}.progress.total } chapters"   → "3 of 5 chapters"
f"Due { {Exam}.date }"                                 → "Due 2026-12-25"
f"{{braces}} and {1 + 1}"                              → "{braces} and 2"
let n = 2 in f"{n} item{if n == 1 then "" else "s"}"   → "2 items"
f"{}"                                                  → error: syntax
f"oops }"                                              → error: syntax
```

### Note definitions

A note can define names once for all its linked fields, in **Definitions** on the note's Options
bar. Each line is a `let` without `in`, a `struct`, an `enum` or a `type`:

- `let name = value` names a value; `let name x y = …` a function; `let rec` one that calls itself.
  Functions may share a name (see [Overloads](#overloads)), and a parameter may have a type:
  `let half (n : number) = n / 2`.
- `enum Name { A, B }` declares an enum (see [Enums](#enums)); `type name = number | string` names a
  type (see [Named types and unions](#named-types-and-unions)).
- `struct name = (field : type, …)` declares a named struct. The struct's name is also a function
  that makes one from a struct with exactly those fields: `person (name = "Ada", age = 36)`.
  Field types are `number`, `string`, `bool`, `date`, `unit`, a struct or enum declared above, and
  `t list`, `a * b` and `a -> b` made from them.

A definition can use the ones above it and read widgets. A name is defined once, except a
function's (an overload); a name a
field defines itself (`let goal = 1 in …`) hides the note's. A definition is worked out only when
a field uses it, so one that fails (a widget it reads is gone) breaks only the fields that use it,
and their error names it: "Division by zero (in zero)". One that can't be typed is listed in the
editor and can't be used until it is fixed; so is one that can't be read (a bracket left open),
and reading goes on at the next line starting with `let`, `struct`, `enum` or `type`. The others still work.

```definitions
# reading targets
struct person = (name : string, age : number)
struct pet = (name : string, age : number)
let goal = 300
let left = goal - {Pages}.value
let ada = person (name = "Ada", age = 36)
let older p = person (name = p.name, age = p.age + 1)
let rec fact n = if n <= 1 then 1 else n * fact (n - 1)
```

```expr
left                                                   → 180
left / goal * 100                                      → 60
ada                                                    → person (name = "Ada", age = 36)
(older ada).age                                        → 37
fact 5                                                 → 120
map person [(name = "Bo", age = 9)]                    → [person (name = "Bo", age = 9)]
let goal = 150 in goal - {Pages}.value                 → 30
older (pet (name = "Rex", age = 3))                    → person (name = "Rex", age = 4)
pet (name = "Rex", age = 3) == ada                     → error: typeMismatch
person (name = "Bo")                                   → error: unknownField
```

A declared struct's type is its name, `person`, and it is closed: it has exactly its fields. Two
named structs never mix, even with the same fields, as in C. A function that reads fields still
takes any struct that has them, so `older` above takes a `pet` too. A struct without a name
(`(name = "Ada", age = 36)`) is given to `person` to make one.

### Built-in structs

Every note has these structs, as if its definitions declared them. A widget output that gives a
struct gives one of them, so `{Chapters}.progress` is a `Progress` and `{Plan}.milestones` a
`Milestone list`. Each name is a type and makes one, like a declared struct: give it a struct with
exactly its fields. Their names are taken: a note can't declare a struct, or anything else, called
`Card`.

| Struct | Fields | Given by |
|---|---|---|
| `Task` | `text : string, done : bool` | a checklist's `entries` |
| `Progress` | `done : number, total : number, percent : number` | a checklist's and a timeline's `progress` |
| `HabitDay` | `date : date, done : bool, note : string` | a habit tracker's `history` |
| `Session` | `date : date, minutes : number, note : string` | a time log's `sessions` |
| `LoggedDay` | `date : date, minutes : number` | a time log's `days` |
| `TimeOfDay` | `hour : number, minute : number` | a countdown's `time` |
| `TimeLeft` | `days : number, hours : number, minutes : number, seconds : number` | a countdown's `left` |
| `ClockTime` | `label : string, city : string, hour : number, minute : number, date : date` | a world clock's `times` |
| `Pin` | `label : string, latitude : number, longitude : number, url : string` | a map's `pins` |
| `Axes` | `x : string, y : string` | a chart's `axes` |
| `Point` | `label : string, value : number` | a chart's `points` |
| `Card` | `front : string, back : string` | a flashcard deck's `pairs` and `current` |
| `Milestone` | `date : date, title : string, description : string, status : string` | a timeline's `milestones` and `upcoming` |

A struct written without a name becomes a named one wherever its type has to be one: beside a
`Card` in a list, given to a function that takes a `Card`, or in the other branch of an `if` from
one. It is then a `Card`, shown and compared as one. On its own it stays a plain struct. The same
goes for a note's own structs (`person`).

A field that takes a list of them, such as a timeline's milestones, also takes structs without a
name, and those may leave out the fields its description says may be left out.

```expr
Card (front = "hola", back = "hello")                  → Card (front = "hola", back = "hello")
map Card [(front = "a", back = "b")]                   → [Card (front = "a", back = "b")]
let front (c : Card) = c.front in map front {Words}.pairs   → ["a", "c", "e"]
{Words}.current == Card (front = "a", back = "b")      → true
(Progress (done = 1, total = 4, percent = 25)).percent → 25
{Words}.pairs + [(front = "g", back = "h")]            → [Card (front = "a", back = "b"), Card (front = "c", back = "d"), Card (front = "e", back = "f"), Card (front = "g", back = "h")]
let back (c : Card) = c.back in back (front = "x", back = "y")   → "y"
let first (c : Card) = c in first (front = "x", back = "y")      → Card (front = "x", back = "y")
(front = "x", back = "y")                              → (front = "x", back = "y")
Card (front = "hola")                                  → error: unknownField
```

### Enums

`enum Name { A, B, C }` declares an enum, as in Java: a type whose values are the constants listed,
written in capitals by convention. `Priority.HIGH` is one of them. A constant has `.name`, the constant's name as
a string, and `.ordinal`, its place in the list from 0, and `Priority.values` is the list of all of
them in order. Constants compare by that order, so `Priority.LOW < Priority.HIGH`, and `string`
and f-strings write a constant as its name. An enum's constants are a type of their own: one is
never a string, and constants of two enums never mix.

Every note has the enum `Color { DEFAULT, RED, AMBER, GREEN, BLUE, VIOLET }`: a widget's colour
link gives one of them.

```definitions
enum Priority { LOW, MEDIUM, HIGH }
struct task = (title : string, level : Priority)
let urgent t = t.level == Priority.HIGH
```

```expr
Priority.HIGH                                         → Priority.HIGH
Priority.MEDIUM.name                                  → "MEDIUM"
Priority.HIGH.ordinal                                 → 2
Priority.values                                       → [Priority.LOW, Priority.MEDIUM, Priority.HIGH]
Priority.LOW < Priority.HIGH                          → true
f"Level: {Priority.LOW}"                              → "Level: LOW"
urgent (task (title = "Exam", level = Priority.HIGH))  → true
match Priority.MEDIUM with | Priority.HIGH -> Color.RED | Priority.MEDIUM -> Color.AMBER | _ -> Color.GREEN   → Color.AMBER
Color.values[3]                                       → Color.GREEN
Priority.URGENT                                       → error: unknownField
Priority.LOW == "LOW"                                 → error: typeMismatch
```

### Named types and unions

`type Name = …` gives a type a name (CamelCase, by convention). It is most useful for a union, written with `|`: a value of
type `number | string` is a number or a string, and each use picks one. Three unions have names
already: `Scalar` is `number | string`, `Sequence` is `string | list`, and `Ordered` is
`number | string | date`; the built-ins' signatures and the widgets' fields use them. A union may
hold `number`, `string`, `bool`, `date`, `unit`, `list`, an enum's name and other unions.

A parameter can be given a type in brackets, `(x : number)`, and so can a struct's field. A
parameter whose type is a union takes any of its members, and a struct with a union field takes
any of them in each struct it makes.

```definitions
type Id = number | string
struct item = (key : Id, label : string)
let show (x : Id) = f"#{x}"
let half (n : number) = n / 2
```

```expr
show 7                                     → "#7"
show "a7"                                  → "#a7"
(item (key = 3, label = "x")).key          → 3
(item (key = "k", label = "x")).key        → "k"
half 9                                     → 4.5
show true                                  → error: typeMismatch
half "9"                                   → error: typeMismatch
```

### Overloads

Functions in a note's definitions may share a name, as in Java: each is an overload, and a call
uses the first one that takes that many values of those types. Overloads that take as many values
must differ in a parameter's type, so give the parameters types. A built-in can't be overloaded:
its name is never a definition's. An overloaded name used
as a value, not called (`map describe xs`), is ambiguous: write `map (fun x -> describe x) xs`.
The overload is picked where the call is written, from what is known there: inside a function
whose parameters have no types, `describe a` takes the first overload that fits any value, so give
such parameters types.

```definitions
enum Size { S, M, L }
let describe (n : number) = f"the number {n}"
let describe (s : string) = f"the string \"{s}\""
let describe (z : Size) = f"size {z.name}"
let describe (a : number) (b : string) = f"{describe a} and {describe b}"
```

```expr
describe 3                         → "the number 3"
describe "hi"                      → "the string \"hi\""
describe Size.M                    → "size M"
describe 1 "a"                     → "the number 1 and the string \"a\""
map (fun x -> describe x) [1, 2]   → ["the number 1", "the number 2"]
map describe [1, 2]                → error: ambiguous
describe true                      → error: typeMismatch
```

## Types

Every value is a **number**, **string**, **bool**, **unit**, **date**, **tuple**, **struct**, **enum** constant, **list** or **function**,
and every expression has one type that is worked out from the expression itself
**before** anything runs. An expression whose types don't fit together is rejected at the place
they disagree, even in a branch that would never run, and nothing is worked out. The link editor
shows the type beside the value (`number`, `string list`, `number -> number`).

Types never change by themselves: `1 + "2"` is a type mismatch, not `3` or `"12"`. Use an
f-string or `string` to build a string from numbers, and `number` to read a number from a string.
Arithmetic takes numbers; `&&`, `||`, `!` and `if` conditions take bools; comparisons take two
values of the same type. Both branches of an `if` have the same type, and every item of a list
has the same type.

```expr
f"Chapter {3} of {12}"                → "Chapter 3 of 12"
1 + "2"                               → error: typeMismatch
today () + 1                          → error: typeMismatch
{Exam}.date > today ()                → true
if 1 then 2 else 3                    → error: typeMismatch
if true then 1 else "one"             → error: typeMismatch
[1, "two"]                            → error: typeMismatch
[1, string 2][1]                     → error: typeMismatch
1 == "1"                              → error: typeMismatch
if false then 1 + "x" else 2          → error: typeMismatch
```

A **date** is a calendar day in local time: a year, month and day, always written `YYYY-MM-DD`,
with no time of day. Dates compare like any other value (earlier is smaller) but don't do
arithmetic: use `add_days`, `add_months` and `days_between`. Results show as
`date "2026-12-25"`, which is also how to write one.

### Writing types

Types are written like this:

| Written | Means |
|---|---|
| `number`, `string`, `bool`, `unit`, `date` | one value of that type |
| `number list` | a list of numbers; `number list list` is a list of lists |
| `number * string` | a pair (tuple) of a number and a string; `(number * string) list` is a list of pairs |
| `(name : string, age : number)` | a struct with those fields; `(city : string, ..)` is any struct with a `city` field |
| `person` | a struct declared in the note's definitions (`struct person = (…)`), by its name |
| `Milestone`, `Pin`, … | a built-in struct, by its name (see Built-in structs) |
| `priority`, `color` | an enum (`enum Priority { … }`), by its name |
| `number \| string` | either type; `Scalar`, `Sequence` and `Ordered` are named unions, and `type` names a note's own |
| `number -> string` | a function from a number to a string |
| `number -> number -> number` | a function that takes two numbers, one at a time: `number -> (number -> number)`, so it can be given both at once or one and then the other |
| `'a`, `'b` | any type, the same one wherever the same letter appears: `'a -> 'a` gives back the type it is given |
| `'a where 'a : Sequence` | any of those types only (for `length`, which takes a string or a list) |
| `'a elem` | an item of `'a`: a string for a string, `number` for a `number list` |
| `unit -> date` | takes `()` (`today ()`) |
| `number*` | in a built-in's signature, any number of values more (`min 1 2 3 4`) |

So `map : ('a -> 'b) -> 'a list -> 'b list` takes a function and a list of what it takes, and
gives a list of what the function gives. A built-in with more than one signature can be called
either way: `round 3.14159` and `round 3.14159 2`.

### Types on values

A type can be written on a value, and it may be the name of a struct or an enum, a built-in one or
the note's own. It goes after a colon: on a parameter in brackets, `(t : task)`; after a `let`'s
name, `let c : Card = …`; after a function's parameters, for its result, `let f x : number = …`;
and on any value in brackets, `(v : Color)`. A value of another type is a mismatch, reported at the value.
A struct written without a name becomes the named one it is given as. No type has to be written.

```definitions
enum Level { EASY, HARD }
struct quiz = (title : string, level : Level)
let easiest (level : Level) : Level = if level > Level.EASY then Level.EASY else level
```

```expr
let c : Card = (front = "a", back = "b") in c               → Card (front = "a", back = "b")
let level : Level = Level.HARD in level.name                → "HARD"
let hard (q : quiz) : bool = q.level == Level.HARD in hard (quiz (title = "Maths", level = Level.HARD))   → true
let levels : Level list = [Level.HARD, Level.EASY] in map easiest levels   → [Level.EASY, Level.EASY]
let (n, word) : number * string = (1, "x") in word          → "x"
(Color.RED : Color)                                         → Color.RED
let level : Level = 3 in 1                                  → error: typeMismatch
let f (n : number) : string = n in f 1                      → error: typeMismatch
let level : Levle = Level.HARD in 1                         → error: unknownName
```

### How types are worked out

Nothing needs a type written on it: a name's type comes from how it is used.
`fun x -> x + 1` must take a number, because `+` takes numbers, so its type is
`number -> number`. A function that never looks at what it is given takes any type:
`fun x -> x` is `'a -> 'a`, and a function named with `let` can be used at a different type each
time. A widget's output has the type listed in the table below.

```expr
let id x = x in [id 1, length (id "ab")]                    → [1, 2]
let first xs = xs[0] in f"{first [1, 2]}{first ["a"]}"    → "1a"
fun x -> x x                                                → error: typeMismatch
fun f -> f 1 + f "a"                                        → error: typeMismatch
```

`fun x -> x x` has no type (`x` would be a function that takes itself), and a function given as a
value has one type inside the body that names it: only `let` names can be used at more than one
type.

## Design choices

Why FireScript is the way it is:

| Rule | Why |
|---|---|
| One `number` type, for whole numbers and decimals alike | Widgets hold decimals (39.2%, 2.5 hours) and whole numbers side by side, and either goes wherever a number goes. So `/` divides exactly (`7 / 2` is 3.5, not 3), there are no float operators (`+.` and the rest), and `//`, `%` and `**` take any numbers. |
| Dividing by 0 is a `divideByZero` error | A field shows a value or an error; there is nothing to catch an exception, and infinity is never what a note means. |
| `{Title}.output` reads a widget | It is the only way a formula sees the note. |
| A `date` type, from `date "2026-12-25"`, `today ()` and widgets | Countdowns, habits and timelines are about days. |
| A small library with flat names: `map`, `sum`, `string`, `days_between`, …, and one way to do each thing: `+` joins lists and strings, `**` raises to a power, `xs[-1]` is the last item, and an f-string builds a string | Formulas are one line, so every function is one word away, with no modules to name, and two names for one job would only be two things to learn. |
| A few built-ins take more than one type (`length` of a string or a list) or any number of values (`min 7 2 5`) | Convenience in a one-line formula. Their types say so: `'a where 'a : sequence`, `number*`. |
| Functions in a note's definitions can share a name (overloads), told apart by how many values they take or by their parameters' types, as in Java | One name for one idea, such as `describe` for a number and for a string. The call picks the overload before anything runs, so a call no overload takes is a type error, not a surprise. |
| Names for unions: `Scalar` (number \| string), `Sequence` (string \| list), `Ordered` (number \| string \| date), and a note's own with `type` | A union written out again and again is hard to read; a name says what it is for. |
| `xs[i]` reads a list's item; the `[` touches the list (`f [0]`, with a space, is a call) | The lists here are what widgets give (a column, a checklist's items), and reading one item is common, so it gets the shortest form; the space tells a position from a list given to a function. |
| No `char` type: `s[i]` is a one-character string | There is nothing else a character would be used for. Strings are text, so a character is a letter, not a byte (`length "é"` is 1). |
| `if` always has an `else` | Nothing has side effects, so an `if` without `else` could only give `()`. |
| `==` and `!=` are equality on every type, functions included: data by what it holds, a built-in or an operator in brackets by its name and the values already given to it, any other function only with itself | Equality should work on every type, functions too. Values have no place in memory here, so data is compared by what it holds. |
| A tuple or struct always needs its brackets: `(1, 2)`, `(a = 1)` | Keeps `,` from being mistaken for something else in a one-line formula. |
| Each `let` names one thing: there is no `let … and … in`, so functions can't call each other, and `and` is an ordinary name | A formula is one line; nesting `let`s says the same thing, one name at a time. |
| `let rec` names only functions | There are no cyclic values here; every list is finite. |
| Ordering two functions with `<` is a type error before anything runs | Errors are found as early as they can be; `==` compares functions instead. |
| `sort` puts numbers, strings or dates in their natural order | The lists widgets give only need ordering one way; `reverse` gives the other. |
| `round x 1` rounds to a number of decimal places; `string` and `number` convert any value | One number type, and a field usually wants a tidy figure or a piece of text. |
| `find` and positions out of range give `-1` or a `noValue` error | There are no exceptions to catch. |
| `random ()` draws from a seed picked when the page opens; `random_seed seed` gives the same number for the same seed | As in Python, a run has its own random values; a value that jumped each time the note is drawn again would be no use, and one kept by a seed (often `today ()`) is there for the dashboard and the PDF. |
| A built-in with an optional last value (`round`, `split`, `slice`, `range`) runs as soon as it has the values it needs | So `round 2.5` is a number, not a function waiting for more. Write `fun x -> round x 1` to keep the second value. |
| The operators are Python's: `==` and `!=` for equality, `+` adds numbers and joins strings or lists (`xs + [x]` adds an item), `//` divides rounding down, `%` is the remainder with the divisor's sign (`-1 % 7` is 6), `**` binds tighter than a minus on its left (`-2 ** 2` is -4), and `!` is not. `&&` and `\|\|` are and and or. `=` only names things | Python's operators are the ones most people already know. Words like `and` and `in` would clash with `let … in`, so and/or are written `&&` and `\|\|`. |
| An answer that is a function is a type mismatch | A field shows a value. |
| Text is written in `"…"` or curly quotes `“…”` | Phone keyboards type curly quotes. |
| Structs are written `(name = …, age = …)`, read with `s.name`, and typed by their fields: no declaration, and a function that reads `s.city` takes any struct with a `city` | `{…}` already reads a widget, so a struct borrows the tuple's brackets; inside them `=` can only name a field, since equality is `==`. Widgets give structs of many shapes, and a formula should use them without declaring each one. As in C, a struct is built whole and read field by field; there is no syntax for a changed copy. |
| A note's definitions are kept with the note, written once in its Options, not in a widget | They belong to the whole note, as a widget's settings belong to it; a widget would take room on the page and could be deleted with the formulas still using it. |
| `struct name = (field : type, …)` declares a named struct; its name makes one from a struct with exactly those fields | Named structs are C's: closed, with a type of their own that never mixes with another. Building one goes through the name, so a typo in a field is caught where it is made. |
| `match … with` picks the first case whose pattern fits, as OCaml's and Python's do; patterns are values, enum constants, lists (`[first, *rest]`, as in Python), tuples and structs, and a case may have an `if` test | A chain of `if … else if` that compares one value is easier to read as cases, and a pattern takes a value apart and names its pieces in one step. |
| Enums are Java's: `enum Priority { LOW, HIGH }`, constants in capitals read as `Priority.LOW`, with `.name`, `.ordinal` and `Priority.values`; a widget's colour is the built-in enum `Color` | A fixed set of options is a type of its own, so a typo (`"gren"`) is an error before anything runs instead of a wrong colour. |
| Not in FireScript: variants with values, exceptions, mutation, loops, statements, modules | Formulas are short, pure and give one value; the language stays small. |
| Errors are values shown in the field; work stops after 100,000 steps | A formula must never hang or crash the note. |
| Case is a convention, not a rule: snake_case values and built-ins, CamelCase types, capital constants | One spelling for each kind of name keeps formulas easy to read, without an error over a capital typed on a phone. |
| A built-in's name can't be a formula's own | `sum` or `day` means the same in every formula, so a formula reads the same wherever it is copied. |

## What widgets offer (outputs)

These are the only values an expression can read. A linked field's output (a counter's `value`,
a rating's `stars`, a status's `state`, a chart's `values`, …) gives the linked value.

<!-- outputs-table: checked against WIDGET_OUTPUTS and TABLE_COLUMN_OUTPUT in noteLinks.js -->
| Widget | Output | Type | Value |
|---|---|---|---|
| Text | `text` | string | The text, without its formatting (line breaks are kept). No value when it is empty. |
| Heading | `text` | string | The heading. No value when it is empty. |
| Quote | `text` | string | The quote, without its formatting (line breaks are kept). No value when it is empty. |
| Quote | `author` | string | Who said it. No value when it is empty. |
| Callout | `text` | string | The callout's text, without its formatting (line breaks are kept). No value when it is empty. |
| Callout | `kind` | string | The callout's kind: "info", "tip", "warning", "danger" or "idea". |
| Code block | `text` | string | The code, as typed. No value when it is empty. |
| Code block | `language` | string | The language the code is coloured as: "plain", "javascript", "python", "java" or "cpp". |
| Equation | `text` | string | The equation as typed, in LaTeX. No value when it is empty. |
| List | `items` | string list | The items, as a list of text from top to bottom (empty lines are skipped). |
| Checklist | `entries` | Task list | Every item as a struct: its text, and whether it is ticked off (done). From top to bottom; empty lines are skipped. |
| Checklist | `progress` | Progress | How far along the list is: items ticked off (done), items in it (total), and the share ticked off, 0–100 (percent; 0 when the list is empty). |
| Habit tracker | `days` | number | Days ticked in the month the widget shows. |
| Habit tracker | `streak` | number | Days ticked in a row, up to today (or up to yesterday, if today is not ticked yet). |
| Habit tracker | `month` | date | The first day of the month the widget shows. |
| Habit tracker | `best_streak` | number | The most days ever ticked in a row, in any month. |
| Habit tracker | `history` | HabitDay list | Every day that is ticked or has a note, as a struct: the date, whether it is ticked (done) and its note ("" when it has none). Earliest first. |
| Time log | `running` | bool | Whether a session is running now. |
| Time log | `elapsed` | number | Seconds in the running session; 0 when none is running. |
| Time log | `today` | number | Minutes logged today, the running session included, to 1 decimal place. |
| Time log | `week` | number | Minutes logged in the last 7 days (today included), the running session included, to 1 decimal place. |
| Time log | `total` | number | Minutes logged in every session, the running one included, to 1 decimal place. |
| Time log | `sessions` | Session list | Every finished session as a struct: the day it began (date), its length in minutes and its note ("" when it has none). Earliest first. |
| Time log | `days` | LoggedDay list | Each day that has time logged, as a struct: the date and the minutes logged that day, the running session included. Earliest first. |
| Toggle | `on` | bool | Whether the toggle is on. |
| Toggle | `state` | string | The name of the state the toggle is in: what it was renamed to, else "On" or "Off". |
| Countdown | `date` | date | The day counted down to. No value until a date is set. |
| Countdown | `seconds` | number | Whole seconds left until the date and time; negative once it has passed. No value until a date is set. |
| Countdown | `time` | TimeOfDay | The time of day counted down to, as a struct of hour (0–23) and minute. No value until a date is set. |
| Countdown | `left` | TimeLeft | The time left as the widget shows it, as a struct: whole days, then the hours, minutes and seconds past them. All 0 once the moment has passed. No value until a date is set. |
| Countdown | `passed` | bool | Whether the moment has passed. No value until a date is set. |
| World clock | `times` | ClockTime list | Each clock as a struct, in the order shown: its label ("" when it has none), the city its time zone names, the time there now (hour 0–23, minute) and the date there now. |
| Map | `pins` | Pin list | Each pin as a struct, in the order dropped: its label ("" when it has none), latitude, longitude, and a url that opens the place on OpenStreetMap. |
| Sketch | `strokes` | number | Strokes and shapes drawn on the sketch. |
| Voice memo | `recorded` | date | The day it was recorded. No value until something is recorded. |
| Voice memo | `seconds` | number | The recording's length in whole seconds. No value until something is recorded. |
| Voice memo | `minutes` | number | The recording's length in minutes (1.5 is a minute and a half). No value until something is recorded. |
| Link | `text` | string | The link's text. No value when it has none. |
| Link | `url` | string | The address linked to. No value until one is set. |
| Image | `url` | string | The image's address. No value until one is set. |
| Image | `caption` | string | The image's caption. No value when it has none. |
| Counter | `value` | number | The count shown. |
| Counter | `step` | number | How much + and − change the count. |
| Progress bar | `percent` | number | The bar's percentage, 0–100. |
| Rating | `stars` | number | Stars given, 0–5. |
| Status | `state` | string | The status: "Not started", "In progress", "Blocked" or "Done". |
| Chart | `target` | number | The target line's value. No value until a target is set. |
| Chart | `axes` | Axes | The axis titles, as a struct: x across, y up ("" when missing). |
| Chart | `points` | Point list | Each value drawn, as a struct of its label ("" when it has none) and value. |
| Picker | `choice` | string | The option last picked. No value until one is picked. |
| Picker | `options` | string list | The options, as a list of text. |
| Flashcards | `cards` | number | Cards in the deck. |
| Flashcards | `pairs` | Card list | Each card as a struct of its front and back (blank cards are skipped). |
| Flashcards | `current` | Card | The card showing now, as a struct of its front and back. No value when the deck is empty. |
| Flashcards | `index` | number | Where the card showing now is in the deck, counting from 0. No value when the deck is empty. |
| Date | `date` | date | The date shown. No value until a date is set. |
| Timeline | `progress` | Progress | How far along the timeline is: milestones marked done (done), milestones in it, dated or not (total), and the share done, 0–100 (percent; 0 when it is empty). |
| Timeline | `milestones` | Milestone list | Each dated milestone as a struct, in the order shown: its date, title, description ("" when missing) and status ("Not started", "In progress" or "Done", as a status widget writes it). Milestones without a date are skipped. |
| Timeline | `upcoming` | Milestone | The milestone not done yet with the earliest date (the first shown, of two on one day), as a struct like a milestones item. No value once every dated one is done. |
| Table | *column header* | string list | One output per column, named by its header: its cells' text, as a list of text from top to bottom (numbers too: "2", not 2). Empty cells are skipped. Use the numbers function to work with them as numbers. |
| Table | *cell address* | string | Any cell, by its address (B2 is column B, row 2; row 1 is the header row): its text, numbers too ("3.5", not 3.5). An empty cell has no value. Use the number function to work with it as a number. |
| Every widget with a colour | `color` | Color | The widget's colour, a constant of the built-in enum Color: Color.DEFAULT when none is set. |

Each widget offers a value once. Outputs that only repeated another (a count, a list or a share
that a struct output already holds) were removed, and the built-ins `fst`, `snd` and `first`
replaced by patterns and positions. A formula saved with one of them keeps working and gives the
same value as before: it is rewritten to the new form when it is worked out, and opens in that form
in the editor.

Outputs that are structs gave tuples, with the same values in the same order, for a short while.
A formula written for those (`let (done, total) = {C}.progress in …`) keeps working: when it only
fits the tuples, it is worked out against them.

| Was | Is now |
|---|---|
| Checklist `done`, `total`, `percent` | `{C}.progress.done`, `{C}.progress.total`, `{C}.progress.percent` |
| Checklist `left` | `{C}.progress.total - {C}.progress.done` |
| Checklist `items` | `map (fun item -> item.text) {C}.entries` |
| Checklist `done_items`, `left_items` | `map (fun item -> item.text) (filter (fun item -> item.done) {C}.entries)`, and `!item.done` for the items left |
| Habit `dates` | `map (fun entry -> entry.date) (filter (fun entry -> entry.done) {H}.history)` |
| Habit `total` | `length (filter (fun entry -> entry.done) {H}.history)` |
| Habit `last` | `last (map (fun entry -> entry.date) (filter (fun entry -> entry.done) {H}.history))` |
| Habit `today` | `any (fun entry -> entry.done && entry.date == today ()) {H}.history` |
| Countdown `days`, `hours`, `minutes` | `{C}.seconds // 86400`, `{C}.seconds // 3600`, `{C}.seconds // 60` (before the date, `{C}.left.days` is the same as the days) |
| World clock `hours`, `minutes` | `map (fun clock -> clock.hour) {W}.times`, `map (fun clock -> clock.minute) {W}.times` |
| Chart `values`, `labels` | `map (fun point -> point.value) {C}.points`, `map (fun point -> point.label) {C}.points` |
| Timeline `dates` | `map (fun milestone -> milestone.date) {T}.milestones` |
| Chart `total` | `sum (map (fun point -> point.value) {C}.points)` |
| Timeline `total`, `done` | `{T}.progress.total`, `{T}.progress.done` |
| Timeline `next` | `(sort (map (fun m -> m.date) (filter (fun m -> m.status != "Done") {T}.milestones)))[0]` |
| `fst p`, `snd p` | `let (a, b) = p in …`, or `(fun (a, _) -> a) p` and `(fun (_, b) -> b) p` |
| `first xs` | `xs[0]` |

**Everything a table gives is text**, numbers included, so its values are always of one type: a
column is always a list of text, never a mix of numbers and text that changes with what someone
typed. To calculate with them, say so: `number` reads one cell, `numbers` reads a column (and
leaves out cells that aren't numbers, such as "n/a"). Both read `1,200`, and `numbers` also reads
`$40`, `75%` and `3.5 h`.

```expr
{Hours}.Day                        → ["Mon", "Tue", "Wed", "Thu"]
{Hours}.Hours                      → ["2", "3.5", "1", "4"]
join {Hours}.Day " · "             → "Mon · Tue · Wed · Thu"
sum (numbers {Hours}.Hours)        → 10.5
sum {Hours}.Hours                  → error: typeMismatch
```

A table's cells are named like a spreadsheet's: column letter, then row number, with row 1 the
header row. A column whose header is itself an address (a column called "B2") is read as the
column. A linked cell's value is what the cell gives, and a column includes its linked cells.

```expr
{Hours}.B3                              → "3.5"
{Hours}.A2                              → "Mon"
{Hours}.A1                              → "Day"
number {Hours}.C2 + number {Hours}.C3   → 35
{Hours}.D9                    → error: unknownOutput
```

A column's number format (money, percent, decimal places) only changes how its cells are shown:
formulas read the text as typed, so a cell shown as `$1,200.00` gives `"1200"`. Inserting,
deleting or moving a row or column from the table's tools rewrites addresses in every formula of
the note to follow their cells: after a row is inserted above row 3, `{Hours}.B3` becomes
`{Hours}.B4`. A formula naming a deleted cell keeps its address. Columns named by their header
need no rewriting.

## What can be linked (inputs)

Accepts is the type the field takes, as FireScript writes it; the link editor shows the same type.
`Scalar` means either a number or a string.

<!-- inputs-table: checked against LINKABLE_INPUTS and COLOR_INPUT in noteLinks.js -->
| Widget | Field | Accepts | Notes |
|---|---|---|---|
| Date | `date` | date | The date shown. |
| Countdown | `date` | date | The day counted down to, from its midnight. |
| Progress bar | `percent` | number | The bar's percentage, rounded to 1 decimal place (39.2) and kept between 0 and 100. |
| Counter | `value` | number | The count shown, rounded to 2 decimal places. While linked, the + and − buttons are hidden. |
| Rating | `stars` | number | Stars given, rounded to 1 decimal place and kept between 0 and 5; a part of a star shows as a part-filled star (3.5 is three and a half). |
| Chart | `values` | number list | The chart's values: a list of numbers, value N going with label N (the first 24 are drawn). |
| Chart | `labels` | Scalar list | The chart's labels: a list of text or numbers, label N going with value N. Commas in a label become spaces. |
| Chart | `target` | number | A target drawn as a dashed line across a bar, line or area chart. |
| Status | `state` | string | One of "Not started", "In progress", "Blocked", "Done" (case does not matter). |
| Table | *cell address* | Scalar | Any body cell, by its address (B2 is column B, row 2; row 1 is the header row): a number or text. While linked, the cell shows the computed value and can't be typed in. |
| Table | *header cell* | Scalar \| list | A header cell (A1, B1, …): text or a number becomes the heading; a list of numbers or text fills the column under it, item N in body row N (items past the last row are not shown; rows past the last item are left empty). A body cell with its own link keeps it. While linked, the cells it fills can't be typed in. |
| Link | `text` | string | The link's text: any text. |
| Link | `url` | string | The address linked to: text such as "https://example.com" (an address without https:// gets it). |
| Image | `url` | string | The image's address: text such as "https://example.com/photo.jpg". |
| Image | `caption` | string | The image's caption: any text. |
| Text | `text` | string | The text: any text, shown without formatting. Line breaks are kept. While linked, it can't be typed in. |
| Heading | `text` | string | The heading: any text. While linked, it can't be typed in. |
| Quote | `text` | string | The quote: any text, shown without formatting. Line breaks are kept. While linked, it can't be typed in; the author still can. |
| Quote | `author` | string | Who said it: any text. While linked, it can't be typed in. |
| Callout | `text` | string | The callout's text: any text, shown without formatting. Line breaks are kept. While linked, it can't be typed in. |
| Callout | `kind` | string | The callout's kind: one of "info", "tip", "warning", "danger", "idea" (case does not matter). While linked, it can't be changed by hand. |
| Code block | `text` | string | The code: any text, shown as written. While linked, it can't be typed in. |
| Code block | `language` | string | The language the code is coloured as: one of "plain", "javascript", "python", "java", "cpp" (case does not matter). While linked, it can't be changed by hand. |
| Equation | `text` | string | The equation, in LaTeX: "\frac{a}{b}" shows as a fraction. While linked, it can't be typed in. |
| List | `items` | Scalar list | The items: a list of text or numbers, one item each (line breaks in an item become spaces; empty items are left out). While linked, items can't be typed in, added or removed. |
| Checklist | `items` | Scalar list | The items: a list of text or numbers, one item each (empty items are left out). Ticks stay with an item's text, so an item keeps its tick while it is in the list. While linked, items can still be ticked but not typed in, added or removed. |
| Habit tracker | `history` | HabitDay list | The whole habit: a list of structs, one per day, such as [(date = date "2026-12-11", done = true, note = "5 km")]; the note may be left out. Days not in the list are not ticked and have no note; a later entry for the same day wins. While linked, days can't be ticked or noted by hand. |
| Time log | `sessions` | Session list | The whole log: a list of structs, one per session, such as [(date = date "2026-12-11", minutes = 25, note = "chapter 3")]; the note may be left out. Sessions with 0 minutes or less are left out. While linked, the log can't be started, stopped or edited by hand. |
| Toggle | `on` | bool | Whether the toggle is on: true or false. While linked, it can't be flipped by hand. |
| Picker | `options` | Scalar list | The options: a list of text or numbers, one option each (empty ones are left out). Pick still chooses among them. While linked, options can't be typed in, added or removed. |
| Flashcards | `pairs` | Card list | The deck: a list of structs, one per card, such as [(front = "hola", back = "hello")]. While linked, cards can still be flipped and stepped through, but not edited, added or removed. |
| Timeline | `milestones` | Milestone list | The milestones: a list of structs, in order, such as [(date = date "2026-12-20", title = "Draft")]. The description may be left out, and so may the status ("Not started", "In progress" or "Done", case does not matter): without one, a milestone keeps the status set by hand on the milestone of that title, and its dot can still be clicked. While linked, milestones can't be typed in, added or removed. |
| Map | `pins` | Pin list | The pins: a list of structs, such as [(label = "Home", latitude = 12.97, longitude = 77.59)]; the label may be left out, and a url (as the pins output gives) is ignored. Latitude is between -90 and 90, longitude between -180 and 180. While linked, pins can't be dropped, moved, renamed or removed. |
| Every widget with a colour | `color` | Color | The widget's colour: Color.DEFAULT, Color.RED, Color.AMBER, Color.GREEN, Color.BLUE or Color.VIOLET. |

A text widget, heading, quote, callout or code block can take its text from a link, and a list,
checklist or picker its items. A checklist keeps each item's tick with the item's text, so ticking
works while it is linked, and an item keeps its tick as long as it stays in the list:

```expr
map (fun item -> item.text) (filter (fun item -> !item.done) {Chapters}.entries)   → ["Chapter 4", "Chapter 5"]
f"Next up: {(filter (fun item -> !item.done) {Chapters}.entries)[0].text}"   → "Next up: Chapter 4"
map (fun item -> upper item) {Shopping}.items  → ["MILK", "EGGS", "BREAD"]
{Week}.text                                   → "Week 50"
```

A header cell takes either kind of value. Text or a number replaces the heading, and the column is
then read by its new name. A list leaves the heading as typed (it can still be edited) and fills
the cells under it, so a column can follow another table's column or a list worked out from it:

```expr
map (fun h -> h * 60) (numbers {Hours}.Hours)     → [120, 210, 60, 240]
f"Total: {sum (numbers {Hours}.Hours)}"           → "Total: 10.5"
```

A status's `state` takes a string that is one of the options listed; any other string shows
"Invalid value". Every widget's `color` takes a constant of the built-in enum `Color`, so a colour
that doesn't exist is a type error. Nothing falls back silently. A colour link saved when it gave
a string (`"green"`) is read as the constant (`Color.GREEN`).

## Built-in functions

<!-- builtins: every entry of BUILTINS in fireScript.js has a section here -->

#### `sum`
`sum : number list -> number`: adds up a list of numbers. An empty list sums to 0.
```expr
sum [3, 4, 5]            → 12
sum []                   → 0
```

#### `avg`
`avg : number list -> number`: the mean of a list of numbers. An empty list has no average.
```expr
avg [2, 4, 9]            → 5
avg []                   → error: noValue
```

#### `min`
`min : number list -> number`, `min : number -> number -> number* -> number`: the smallest number. Also takes the numbers one by one: min 7 2 5.
```expr
min 7 2 5                → 2
min [7, 2, 5]            → 2
```

#### `max`
`max : number list -> number`, `max : number -> number -> number* -> number`: the largest number. Also takes the numbers one by one: max 7 2 5.
```expr
max [7, 2, 5]            → 7
max 1 9                  → 9
```

#### `count`
`count : 'a -> 'a elem -> number where 'a : Sequence`: how many times the value is in the list, or the part in the string, as in Python. For how many items a list has, use length.
```expr
count [1, 2, 1, 3] 1     → 2
count "banana" "an"     → 2
length [4, 8, 15]        → 3
```

#### `numbers`
`numbers : 'a list -> number list where 'a : Scalar`: reads a list as numbers, in order: a number stays as it is, and text that reads as one becomes it ("1,200", "$40", "75%" and "3.5 h" all count). Anything else is left out. Use it on a table column, whose items are text.
```expr
numbers ["4", "n/a", "$2.5"]      → [4, 2.5]
sum (numbers {Hours}.Hours)       → 10.5
```

#### `round`
`round : number -> number`, `round : number -> number -> number`: rounds to a whole number, or to that many decimal places.
```expr
round 3.14159 2          → 3.14
round 2.5                → 3
```

#### `abs`
`abs : number -> number`: the number without its sign.
```expr
abs (-4)                 → 4
```

#### `map`
`map : ('a -> 'b) -> 'a list -> 'b list`: applies the function to every item and returns the new list.
```expr
map (fun x -> x * 10) [1, 2, 3]       → [10, 20, 30]
```

#### `filter`
`filter : ('a -> bool) -> 'a list -> 'a list`: keeps the items for which the function returns true.
```expr
filter (fun x -> x > 7) [5, 12, 8, 20]  → [12, 8, 20]
```

#### `reduce`
`reduce : ('b -> 'a -> 'b) -> 'b -> 'a list -> 'b`: reduces the list to one value, from the first item to the last, starting from start: reduce f a [x, y] is f (f a x) y.
```expr
reduce (fun total x -> total * x) 1 [1, 2, 3, 4]  → 24
reduce (fun total x -> total + x) 10 [1, 2, 3]  → 16
```

#### `length`
`length : 'a -> number where 'a : Sequence`: how many characters a text has, or how many items a list has.
```expr
length "hello"           → 5
length [1, 2]            → 2
```

### Numbers

#### `floor`
`floor : number -> number`: rounds down to a whole number.
```expr
floor 3.7                → 3
floor (-3.2)             → -4
```

#### `ceil`
`ceil : number -> number`: rounds up to a whole number.
```expr
ceil 3.2                 → 4
```

#### `clamp`
`clamp : number -> number -> number -> number`: keeps the number between low and high.
```expr
clamp 140 0 100          → 100
clamp (-5) 0 100         → 0
clamp 5 10 0             → error: invalidValue
```

#### `sqrt`
`sqrt : number -> number`: the square root. Negative numbers have none.
```expr
sqrt 81                  → 9
sqrt (-1)                → error: invalidValue
```

#### `median`
`median : number list -> number`: the middle number once the list is sorted (the mean of the two middle ones for an even count).
```expr
median [7, 1, 4, 10]     → 5.5
median (numbers {Hours}.Hours)    → 2.75
```

### Lists

#### `sort`
`sort : 'a list -> 'a list where 'a : Ordered`: the list in order, smallest, A or earliest first. All items must be numbers, all text or all dates.
```expr
sort [3, 1, 2]                   → [1, 2, 3]
sort ["pear", "Apple", "fig"]    → ["Apple", "fig", "pear"]
sort [1, "a"]                    → error: typeMismatch
```

#### `reverse`
`reverse : 'a list -> 'a list`: the list back to front.
```expr
reverse [1, 2, 3]                → [3, 2, 1]
(sort (numbers {Hours}.Pages))[-1]        → 30
```

#### `zip`
`zip : 'a list -> 'b list -> ('a * 'b) list`: pairs the items of two lists by position: the first with the first, and so on. It stops at the end of the shorter list.
```expr
zip ["Mon", "Tue"] [3, 5]                → [("Mon", 3), ("Tue", 5)]
zip [1, 2, 3] ["a"]                      → [(1, "a")]
map (fun (d, n) -> f"{d}: {n}") (zip ["Mon", "Tue"] [3, 5])       → ["Mon: 3", "Tue: 5"]
zip [1] 2                                → error: typeMismatch
```

#### `zip_with`
`zip_with : ('a -> 'b -> 'c) -> 'a list -> 'b list -> 'c list`: runs the function on the items of two lists by position, the first with the first and so on, and gives the list of what it gives. It stops at the end of the shorter list.
```expr
zip_with (fun a b -> a * b) [2, 3] [10, 100]   → [20, 300]
zip_with (+) [1, 2] [3, 4, 5]                  → [4, 6]
sum (zip_with (fun price n -> price * n) [2.5, 4] [2, 3])   → 17
```

#### `unzip`
`unzip : ('a * 'b) list -> 'a list * 'b list`: splits a list of pairs into two lists: the first of each pair, and the second.
```expr
unzip [("Mon", 3), ("Tue", 5)]           → (["Mon", "Tue"], [3, 5])
let (days, counts) = unzip [("Mon", 3), ("Tue", 5)] in sum counts   → 8
```

#### `intersect`
`intersect : 'a list -> 'a list -> 'a list`: the items of the first list that are also in the second (compared with ==), in the first list's order.
```expr
intersect [1, 2, 3, 4] [4, 2, 9]         → [2, 4]
intersect ["a", "b"] ["c"]               → []
intersect [1] ["a"]                      → error: typeMismatch
```

#### `difference`
`difference : 'a list -> 'a list -> 'a list`: the items of the first list that are not in the second (compared with ==), in the first list's order.
```expr
difference [1, 2, 3, 4] [4, 2, 9]        → [1, 3]
difference ["a", "b", "a"] ["b"]         → ["a", "a"]
```

#### `range`
`range : number -> number list`, `range : number -> number -> number list`, `range : number -> number -> number -> number list`: whole numbers counted up to (not including) stop, as in Python: range 4 is 0 to 3, range 1 5 is 1 to 4, and range 0 10 2 steps by 2 (a negative step counts down). At most 1,000 numbers; the bounds must be whole numbers and the step not 0.
```expr
range 4                              → [0, 1, 2, 3]
range 1 5                            → [1, 2, 3, 4]
range 0 10 3                         → [0, 3, 6, 9]
range 5 0 (-2)                       → [5, 3, 1]
range 3 1                            → []
sum (map (fun x -> x * x) (range 1 5))  → 30
range 0 1.5                          → error: invalidValue
```

#### `any`
`any : ('a -> bool) -> 'a list -> bool`: true when the function returns true for at least one item.
```expr
any (fun x -> x > 8) [3, 9, 4]  → true
any (fun p -> p == "0") {Hours}.Pages  → true
```

#### `all`
`all : ('a -> bool) -> 'a list -> bool`: true when the function returns true for every item (and for an empty list).
```expr
all (fun x -> x > 2) [3, 9, 4]  → true
all (fun h -> h >= 2) (numbers {Hours}.Hours)  → false
```

#### `contains`
`contains : 'a -> 'a elem -> bool where 'a : Sequence`: whether the list has the value (compared with =), or the text has the other text in it.
```expr
contains [1, 2, 3] 2                 → true
contains "In progress" "prog"        → true
contains "In progress" "PROG"        → false
contains {Lunch}.options "Soup"      → true
```

### Text

#### `join`
`join : 'a list -> string`, `join : 'a list -> string -> string`: writes the items out as one string, with the separator between them; without one, they are written straight after each other.
```expr
join [1, 2, 3] " + "     → "1 + 2 + 3"
join ["a", "b"] ", "     → "a, b"
join [1, 2, 3]           → "123"
```

#### `upper`
`upper : string -> string`: the text in capitals.
```expr
upper "done"             → "DONE"
```

#### `lower`
`lower : string -> string`: the text in small letters.
```expr
lower "Green"            → "green"
```

#### `string`
`string : 'a -> string`: the value written out as a string, the way an f-string writes it.
```expr
string 3.5               → "3.5"
string [1, 2]            → "1, 2"
```

#### `number`
`number : 'a -> number where 'a : Scalar`: reads a number from text; a number is returned as it is. Text that is not a number is an invalid value.
```expr
number "42"              → 42
number "1,200"           → 1200
number "abc"             → error: invalidValue
```

#### `trim`
`trim : string -> string`: the text without spaces at either end.
```expr
trim "  done  "          → "done"
```

#### `capitalize`
`capitalize : string -> string`: the text with its first letter in capitals.
```expr
capitalize "in progress"         → "In progress"
capitalize (lower "DONE")        → "Done"
```

#### `split`
`split : string -> string list`, `split : string -> string -> string list`: cuts the text into a list of texts: at the separator, or into words if there is none.
```expr
split "a, b, c" ", "                     → ["a", "b", "c"]
split "  read two chapters "             → ["read", "two", "chapters"]
length (split "one two three")           → 3
```

#### `replace`
`replace : string -> string -> string -> string`: replaces every copy of find in the text with the other text. Case matters.
```expr
replace "a-b-c" "-" " "                  → "a b c"
replace "Not started" "Not " ""          → "started"
```

#### `slice`
`slice : 'a -> number -> 'a where 'a : Sequence`, `slice : 'a -> number -> number -> 'a where 'a : Sequence`: the part from position start up to (not including) end. Positions count from 0; negative ones count from the end.
```expr
slice "Chapter 4" 0 7                    → "Chapter"
slice "report.pdf" (-3)                  → "pdf"
slice {Hours}.Pages 1 3                  → ["25", "0"]
```

#### `starts_with`
`starts_with : string -> string -> bool`: whether the text begins with the other text. Case matters, as in Python.
```expr
starts_with "Chapter 4" "Chap"            → true
starts_with "Chapter 4" "chap"            → false
```

#### `ends_with`
`ends_with : string -> string -> bool`: whether the text ends with the other text. Case matters, as in Python.
```expr
ends_with "report.pdf" ".pdf"             → true
```

#### `find`
`find : string -> string -> number`: where the part first appears in the text, counting from 0, or -1 if it does not. Case matters, as in Python.
```expr
find "In progress" "prog"                → 3
find "In progress" "Prog"                → -1
find "Done" "x"                          → -1
```

#### `repeat`
`repeat : string -> number -> string`: the text that many times over (at most 1,000 characters in all).
```expr
repeat "★" 3                             → "★★★"
repeat "ab" 600                          → error: stepLimit
```

### Dates

#### `today`
`today : unit -> date`: today's date.
```expr
today ()                 → date "2026-12-11"
```

#### `date`
`date : 'a -> date where 'a : string | date`, `date : number -> number -> number -> date`: a date from "2026-12-25" (YYYY-MM-DD and nothing else), or from its year, month and day. A day that doesn't exist is an invalid value.
```expr
date 2026 12 25          → date "2026-12-25"
date "2026-02-30"        → error: invalidValue
date "2026-12-25 09:00"  → error: invalidValue
date "25/12/2026"        → error: invalidValue
```

#### `year`
`year : date -> number`: the year.
```expr
year (date "2026-12-25")         → 2026
```

#### `month`
`month : date -> number`: the month, 1 (January) to 12.
```expr
month (date "2026-12-25")        → 12
```

#### `day`
`day : date -> number`: the day of the month, 1 to 31.
```expr
day (date "2026-12-25")          → 25
```

#### `weekday`
`weekday : date -> number`: the day of the week, 1 (Monday) to 7 (Sunday).
```expr
weekday (date "2026-12-25")      → 5
```

#### `add_days`
`add_days : date -> number -> date`: the date that many days later (earlier for a negative number). Parts of a day are dropped.
```expr
add_days (date "2026-12-25") 10   → date "2027-01-04"
```

#### `add_months`
`add_months : date -> number -> date`: the same day that many months later, or the month's last day when it is shorter.
```expr
add_months (date "2026-01-31") 1  → date "2026-02-28"
```

#### `days_between`
`days_between : date -> date -> number`: whole calendar days from the first date to the second; negative when the second is earlier.
```expr
days_between (today ()) {Exam}.date  → 14
days_between (today ()) {Plan}.milestones[1].date  → 9
```

### Random

`random`, `random_int`, `pick` and `shuffle` draw from a seed picked when the page opens, as in
Python, where each run has its own: a value stays the same while the note is edited and drawn
again, and is new the next time the page is opened. Two fields with the same formula draw their
own values. The dashboard and the PDF draw their own too. For a value that stays put everywhere,
use the `_seed` form and give it a seed: the same seed always gives the same value. To draw a new one, change the seed: a counter called "Roll" makes a roll button
(`random_int_seed 1 6 {Roll}.value`), and `today ()` gives one value per day. The seed can be any
value: a number, text, a date or a list. Formulas saved when these functions took a seed are read
as the `_seed` form, so their values stay put.

#### `random`
`random : unit -> number`: a number from 0 up to (not including) 1, new each visit, as in Python: it stays the same while the note is edited and changes when the page is opened again. For one that stays put, use random_seed.

#### `random_int`
`random_int : number -> number -> number`: a whole number from min to max, both included, new each visit. A min or max with decimals is brought in to the nearest whole number inside the range (1.5 to 6.8 is 2 to 6). A range with no whole number in it is an invalid value. For one that stays put, use random_int_seed.
```expr
random_int 1.2 1.8                           → error: invalidValue
```

#### `pick`
`pick : 'a list -> 'a`: one item of the list, picked anew each visit. An empty list has none. For one that stays put, use pick_seed.
```expr
pick []                                → error: noValue
```

#### `shuffle`
`shuffle : 'a list -> 'a list`: the same items in a new order each visit. For an order that stays put, use shuffle_seed.

#### `random_seed`
`random_seed : 'a -> number`: a number from 0 up to (not including) 1 that the seed picks: the same seed always gives the same number. The seed can be any value, such as a counter's value or today ().
```expr
random_seed 42                           → 0.307730579
random_seed 42 == random_seed 42         → true
```

#### `random_int_seed`
`random_int_seed : number -> number -> 'a -> number`: a whole number from min to max, both included, that the seed picks: the same seed always gives the same number. Bounds work as in random_int.
```expr
random_int_seed 1 6 42                            → 2
random_int_seed 1 6 {Pages}.value                 → 2
map (fun i -> random_int_seed 1 6 i) (range 1 6)  → [5, 5, 6, 1, 2]
random_int_seed 0.5 6.5 42                        → 2
random_int_seed 1.2 1.8 42                        → error: invalidValue
```

#### `pick_seed`
`pick_seed : 'a list -> 'b -> 'a`: one item of the list, which the seed picks: the same seed always picks the same item. An empty list has none.
```expr
pick_seed ["Soup", "Salad", "Curry"] 42     → "Soup"
pick_seed {Lunch}.options (today ())        → "Salad"
pick_seed [] 42                             → error: noValue
```

#### `shuffle_seed`
`shuffle_seed : 'a list -> 'b -> 'a list`: the same items in an order the seed picks: the same seed always gives the same order.
```expr
shuffle_seed [1, 2, 3, 4, 5] 42             → [5, 1, 2, 3, 4]
shuffle_seed {Shopping}.items 7             → ["Bread", "Eggs", "Milk"]
```

## Errors

An error shows in the linked field as a warning sign and a short message, with the expression in
the tooltip. In the editor, the part of the expression where it happened is underlined.

<!-- errors-table: one row per ERROR_CODES entry in fireScript.js -->
| Code | Message | Cause | Fix |
|---|---|---|---|
| `syntax` | Can't read this expression | A missing bracket, quote or operand, or an unknown symbol. | Look at the underlined place. |
| `unknownName` | Unknown name: … | A name that is not a `let` name, a function's parameter or a built-in. A plain `let` can't use its own name: write `let rec` for that. | Check the spelling; built-ins are lower case. |
| `unknownOutput` | That widget has no value called … | The widget doesn't offer that output (see the outputs table), or a table has no such column. | Pick the output from the suggestions. |
| `sourceMissing` | Source missing | No widget in this note has that title or id: it was deleted, or the title is shared by two widgets. | Pick the widget again, or give it a unique title. |
| `circular` | Circular link | The link reads, directly or through other links, a value that depends on itself. Every widget in the loop shows it. | Remove one link in the loop. |
| `typeMismatch` | Type mismatch: expected …, found … | Types that don't fit together, found before anything is worked out: text in arithmetic, a number as an `if` condition, branches or list items of different types. A value that only turns out wrong once worked out, such as a string list given to a number field, shows the same message with both types. | Convert or pick a value of the right type: `string 3`, `number "3"`. |
| `invalidValue` | Invalid value | A status or colour expression gave text that is not one of the options, or a function was given a value it can't use (`number "abc"`, `sqrt (-1)`). | Use one of the options listed above. |
| `noValue` | No value yet | The source has nothing to give: a countdown with no date, or the average of an empty list. | Fill in the source. |
| `divideByZero` | Division by zero | Dividing by 0, e.g. by an empty checklist's total. | Guard it: `let p = {X}.progress in if p.total == 0 then 0 else p.done / p.total`. |
| `wrongArgs` | Wrong number of values given | A function was called with too few or too many arguments. | Check the signature above. |
| `stepLimit` | Too much to work out | The expression took more than 100,000 steps, called functions more than 1,000 deep (usually a `let rec` that never stops), or is written more than 100 levels deep. | Simplify it, or check that a recursive function reaches its stopping case. |
| `notCallable` | Only a function can be called | A call of something that isn't a function: `5(1)`, or a name given a number or text. | Call a function, or drop the brackets after the value. |
| `unknownField` | No field … in … | Reading a field a struct doesn't have, such as `{Chapters}.progress.left`, or a constant an enum doesn't have. | Check the field's name in the struct's type. |
| `ambiguous` | Can't tell which … is meant | Two overloads that take as many values of types that can't be told apart, or an overloaded function used as a value (`map describe xs`). | Give the parameters types, or call it in a function: `map (fun x -> describe x) xs`. |
| `builtinName` | … is a built-in's name | A `let`, a parameter, a pattern, a struct or a type named like a built-in (`let sum = 3`, `fun day -> …`). | Pick another name: `total`, `entry`. |
| `noMatch` | No case fits … | A `match` with no case whose pattern fits the value. | Add a last case `\| _ -> …`. |

```expr
{Nowhere}.value          → error: sourceMissing
{Chapters}.pages         → error: unknownOutput
pages + 1                → error: unknownName
1 / 0                    → error: divideByZero
round 1 2 3              → error: wrongArgs
(1 + 2                   → error: syntax
match 3 with | 1 -> "one"  → error: noMatch
```

## Limits

- **Every expression finishes.** Without `let rec`, every expression that passes the type check
  finishes by itself: a function can't be given to itself (`fun x -> x x` has no type), which is
  what endless recursion needs. With `let rec`, a function can call itself forever, and the limits
  stop it: at most 100,000 evaluation steps, calls at most 1,000 deep, and an expression written
  at most 100 levels deep. Past any of them the field shows "Too much to work out".
- **Same note only:** references never reach other notes.
- **Allowlisted values only:** expressions read only the outputs listed above, and only the
  fields listed above can be linked.

## Sample note used by the examples

The recipes and the error examples run against this note, with "now" at 11 December 2026, noon.

| Title | Widget | Contents | Outputs |
|---|---|---|---|
| Chapters | Checklist | Chapter 1 to Chapter 5, the first 3 ticked | `progress` (3, 5), `left` 2, `percent` 60, `left_items` ["Chapter 4", "Chapter 5"] |
| Shopping | List | Milk, Eggs, Bread | `items` ["Milk", "Eggs", "Bread"] |
| Week | Heading | Week 50 | `text` "Week 50" |
| Study | Habit tracker | December 2026: 1–3 and 8–11 ticked, a note "ill" on the 5th | `days` 7, `streak` 4, `total` 7, `last` date "2026-12-11" |
| Exam | Countdown | 25 December 2026, 9:00 | `date` date "2026-12-25", `days` 13, `hours` 333 |
| Pages | Counter | 120 | `value` 120 |
| Essay | Progress bar | 40% | `percent` 40 |
| Hours | Table | Day / Hours / Pages: Mon 2 10, Tue 3.5 25, Wed 1 0, Thu 4 30 | `Day` ["Mon", "Tue", "Wed", "Thu"], `Hours` ["2", "3.5", "1", "4"], `Pages` ["10", "25", "0", "30"] |
| Focus | Rating | 4 stars | `stars` 4 |
| Stage | Status | Blocked | `state` "Blocked" |
| Lunch | Picker | Soup, Salad, Curry; Curry picked | `choice` "Curry", `options` ["Soup", "Salad", "Curry"] |
| Words | Flashcards | 3 cards (`a`/`b`, `c`/`d`, `e`/`f`) | `cards` 3, `pairs` [("a", "b"), ("c", "d"), ("e", "f")] |
| Due | Date | 15 January 2027 | `date` date "2027-01-15" |
| Plan | Timeline | Outline 1 Dec (done), Draft 20 Dec, Final 10 Jan 2027 | `total` 3, `done` 1, `next` date "2026-12-20" |

## Recipes

**A progress bar from a checklist** (progress `percent`). The second is the same thing spelled
out.

```expr
{Chapters}.progress.percent                       → 60
{Chapters}.progress.done / {Chapters}.progress.total * 100   → 60
```

**Status Done when the checklist is complete** (status `state`).

```expr
if {Chapters}.progress.percent == 100 then "Done" else "In progress"    → "In progress"
if {Chapters}.progress.done == 0 then "Not started" else if {Chapters}.progress.percent == 100 then "Done" else "In progress"   → "In progress"
```

**Colour red when a deadline is near** (any widget's `color`).

```expr
if {Exam}.left.days < 3 then "red" else if {Exam}.left.days < 14 then "amber" else "default"    → "amber"
```

**A chart from a table column** (chart `values`).

```expr
numbers {Hours}.Hours                           → [2, 3.5, 1, 4]
map (fun p -> p / 10) (numbers {Hours}.Pages)   → [1, 2.5, 0, 3]
```

**A streak bonus with let and if** (counter `value`).

```expr
let streak = {Study}.streak in if streak >= 7 then 100 else streak * 10     → 40
```

**Totals and averages over a column** (counter `value`).

```expr
sum (numbers {Hours}.Hours)                                       → 10.5
round (avg (numbers {Hours}.Hours)) 1                             → 2.6
length (filter (fun p -> p > 0) (numbers {Hours}.Pages))          → 3
reduce (fun total p -> total + p) 0 (numbers {Hours}.Pages)    → 65
sum (map (fun h -> h * 60) (numbers {Hours}.Hours))               → 630
```

**Weeks left, to one decimal place** (counter `value`).

```expr
round ({Exam}.left.days / 7) 1         → 1.9
```

**Pages per day still needed** (counter `value`).

```expr
let left = 300 - {Pages}.value in round (left / max {Exam}.left.days 1) 1       → 13.8
```

**Days noted but not ticked** (any number field).

```expr
length (filter (fun entry -> !entry.done && entry.note != "") {Study}.history)   → 1
```

**A habit that follows another** (habit `history`). The whole habit is set at once: every day
ticked in Study is ticked here in its first two days, and a rest day is added with a note.

```expr
let first_days = filter (fun entry -> entry.done && entry.date < date "2026-12-03") {Study}.history in first_days + [(date = date "2026-12-05", done = false, note = "rest")]   → [HabitDay (date = date "2026-12-01", done = true, note = ""), HabitDay (date = date "2026-12-02", done = true, note = ""), HabitDay (date = date "2026-12-05", done = false, note = "rest")]
```

**A habit ticked by a time log** (habit `history`). With a time log titled Study log, every day
with 25 minutes or more is ticked: `map (fun entry -> (date = entry.date, done = true, note = "")) (filter (fun entry -> entry.minutes >= 25) {Study log}.days)`.
`days` adds up a day's sessions, so two short sessions on one day count together.

**A note that switches mode** (any field). With a toggle titled Exam week, a field can follow it:
`if {Exam week}.on then {Exam}.left.days else {Chapters}.progress.done`.

**Checklist progress in words** (any text field). A struct's fields are read with a dot.

```expr
let p = {Chapters}.progress in f"{p.done} of {p.total} done"   → "3 of 5 done"
```

**Time to the exam as the countdown shows it** (any text field).

```expr
let left = {Exam}.left in f"{left.days} days, {left.hours} hours"   → "13 days, 21 hours"
```

**Rating from a habit** (rating `stars`).

```expr
clamp (ceil ({Study}.days / 2)) 0 5                      → 4
```

**Colour from another widget's status** (any widget's `color`).

```expr
if {Stage}.state == "Blocked" then "red" else "default"  → "red"
```

**Hours left, and items left per day** (counter `value`).

```expr
{Exam}.seconds // 3600                                   → 333
round (({Chapters}.progress.total - {Chapters}.progress.done) / max {Exam}.left.days 1) 2   → 0.15
```

**Every clock as a line of text** (a list's `items`). A clock without a label shows its city.

```
map (fun clock -> f"{if clock.label == "" then clock.city else clock.label} {clock.hour}:{clock.minute}") {Clocks}.times
```

**Milestones still open, with their titles** (a list's `items`).

```
map (fun m -> m.title) (filter (fun m -> m.status != "Done") {Plan}.milestones)
```

**A colour picked from a widget's value** (a widget's `color`).

```expr
if starts_with {Lunch}.choice "C" then Color.AMBER else Color.DEFAULT   → Color.AMBER
match {Lunch}.choice with | "Soup" -> Color.BLUE | "Curry" -> Color.RED | _ -> Color.DEFAULT   → Color.RED
upper (split {Stage}.state)[0]                                  → "BLOCKED"
```

**A countdown to the next milestone** (countdown `date`), and **days of the week studied** (counter `value`).

```expr
(sort (map (fun m -> m.date) (filter (fun m -> m.status != "Done") {Plan}.milestones)))[0]   → date "2026-12-20"
length (filter (fun entry -> entry.done && weekday entry.date <= 5) {Study}.history)   → 7
```

**A cell worked out from its row** (a table cell, say D2 in a "Pages per hour" column).

```expr
round (number {Hours}.C2 / number {Hours}.B2) 1         → 5
```

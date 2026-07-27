# BC Internal Medicine — job map & relocation guide

An interactive map of every General Internal Medicine position listed on
[Health Match BC](https://www.healthmatchbc.org/) for British Columbia, paired with a
relocation profile for each community.

**Live page:** see the repository's GitHub Pages link.

## What's in it

- **58 postings** across **26 communities**, collapsed to **45 unique listings**
  (six sets of postings repeat the same text under different reference codes).
- For each position: a plain-language summary, **call requirement and call split**,
  **ICU expectation**, practice type, teaching, group size, compensation, incentives,
  requisites, and the complete posting text as published.
- For each community: population, nearest tertiary centre, distance to Vancouver
  (including ferry and flight realities), cost of living, detached-home benchmark,
  rent, commute, school quality, private and Catholic schools, Crime Severity Index,
  monthly climate normals, an assessment of the feasibility of starting an
  **outpatient internal medicine clinic**, and honest pros and cons for a family.

## How the data was assembled

- Job data was scraped deterministically from the Health Match BC vacancy pages
  (`scrape.py`), parsing the pages' own field markup rather than summarising them,
  so the posting text is verbatim.
- The **On Call** field is empty on all 58 postings at source, so call details were
  extracted from the description prose. Call information was recoverable for 41 of 58
  postings, ICU expectations for 23.
- Community figures were researched from Statistics Canada, Environment and Climate
  Change Canada climate normals, real-estate board MLS HPI benchmarks, CMHC rental
  reports and municipal sources. Every statistic carries its vintage. Where a figure
  could not be sourced it is marked **Unknown** rather than estimated.
- Photographs are the lead image of each community's Wikipedia article, reused under
  the licence shown on each photograph.

## Caveats

Prices, rankings and crime statistics move. Anything decision-critical should be
verified against the linked source before acting on it. Several school rankings are
unavailable because the Fraser Institute stopped publishing its BC secondary-school
report card after 2020.

This page is a personal research aid. It is not affiliated with Health Match BC or
with any health authority.

## Running locally

No build step — it is static:

```
python -m http.server 8000
```

then open <http://localhost:8000>.

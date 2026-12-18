# afrobite
online restaurant for browsing Ghanaian traditional meals and ordering food

## Loading skeletons
While the menu loads from the database, pages show grey placeholder shapes in
their layout (`components/skeleton/`). A page container opts in with
`data-skeleton="<template>"`; the templates are listed in `skeleton.js`.

## Link previews
When the site's address is shared (WhatsApp, iMessage, Facebook, X, Slack…),
apps show a card built from the `og:` tags in each page's `<head>` and the
image `assets/images/share-preview.jpg` (1200 × 630). The tags use the full
address `https://aduamah-annan.github.io/afrobite/`; if the site moves to its
own domain, replace that address in every page's `<head>`.

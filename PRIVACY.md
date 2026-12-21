# ExhibitWeave privacy policy

Last updated: 21 December 2026

ExhibitWeave is an Atlassian Forge app for Jira and Rovo, built by an independent developer for Codegeist 2026. This policy explains what the app reads, stores and sends.

## What the app reads from your Atlassian site

- **Jira:** the dates of an exhibition's linked Jira issue, if one is linked, and the project you name when you create tasks. With your confirmation it creates Jira tasks (approval, deinstall, condition check, install, relighting) in that project.
- **Your Atlassian account ID:** used to check permissions and to record who performed an action.

The app does not read other issues, comments, attachments or Confluence content.

## What the app stores

All data is stored in Atlassian's Forge platform (Forge SQL and Forge key-value storage) for the site where the app is installed. Nothing is copied to servers run by the developer.

- **Exhibition planning data:** exhibitions, venues, objects, light budgets and exposure history. A fresh install contains only fictional sample data.
- **Audit log:** the time, the Atlassian account ID of the person, the action (for example, creating tasks) and its target.
- **Conservator account IDs** assigned to objects, if you add them.
- **Sensitive object notes** are encrypted with AES-256-GCM before they are stored.
- **Partner API keys,** if issued, are stored only as bcrypt hashes.

## What the app sends outside Atlassian

When you use **Exhibitions Worldwide** or the Rovo action that searches exhibitions, the app sends the selected country and your search keyword to these public open-data services:

- api.artic.edu (Art Institute of Chicago)
- opendata.paris.fr (City of Paris)
- apis.data.go.kr (Korea Culture Information Service)
- museumcollection.tokyo (Tokyo Museum Collection)
- api.europeana.eu (Europeana)
- api.deutsche-digitale-bibliothek.de (Deutsche Digitale Bibliothek)

No account IDs, Jira content or planning data are sent to them. The app uses no analytics, tracking or advertising, and does not sell or share data.

## Retention and deletion

Data stays in your site's Forge storage while the app is installed. When you uninstall the app, Atlassian's Forge platform removes the app's stored data according to its data retention rules.

## Contact

Questions or requests: open an issue at https://github.com/M30ws3r/Exhibit-Weave/issues

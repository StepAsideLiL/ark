# Store custom Field values as JSON on Notes

Custom **Shapes** are authored from the front end, so they cannot map to static database tables. All **Notes** share one table with common columns, and each Note stores its **Field** values in a JSON payload validated against its **Shape**; we do not create physical tables or columns per Shape, nor use entity-attribute-value rows.

## Considered Options

- **JSON payload per Note**: simple Shape evolution, one stable schema, easy loading of a whole Note.
- **Physical tables per Shape**: strong database typing, but requires runtime DDL and makes migrations and queries shape-dependent.
- **EAV rows**: flexible but makes a Note expensive to reconstruct and queries awkward to compose.

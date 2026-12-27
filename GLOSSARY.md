# ARK

The shared language for ARK's content and editing concepts.

## Language

**Workspace**:
The local collection of **Shapes** and **Notes**, owned by a single user.
_Avoid_: Site, tenant, database

**Shape**:
The definition of a kind of **Note**, determining its custom **Fields**. The built-in `note` **Shape** defines none, and users can author custom **Shapes** such as `book`.
_Avoid_: Note type, post type, schema

**Note**:
A content item in a **Workspace** with a title, an optional Markdown body, and values for the **Fields** of its **Shape**.
_Avoid_: Post, page, entry

**Field**:
A named value defined by a **Shape** and stored on each of its **Notes**.
_Avoid_: Property, attribute, meta

**Field Kind**:
The type of value a **Field** holds: Text, Long Text, Number, Boolean, Date, Select, or Multi Select.
_Avoid_: Field type, datatype

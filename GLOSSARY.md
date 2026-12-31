# ARK

The shared language for ARK's content and editing concepts.

## Language

**Workspace**:
The local collection of **Shapes** and **Notes**, owned by a single user.
_Avoid_: Site, tenant, database

**ARK Workspace**:
A local directory listed in the **Workspace Registry**, where its **Workspace** data is stored. Registry membership is the only thing that makes a directory an ARK Workspace; an unregistered directory is not recognized even if it contains ARK data.
_Avoid_: Project folder, repo, Bun workspace

**OS Config**:
The per-user ARK configuration directory provided by the operating system's user-config conventions.
_Avoid_: OS registry, system settings

**Workspace Registry**:
The OS Config's record of the **Default Workspace Directory** and the registered **ARK Workspaces**. Membership is the sole recognition of an ARK Workspace; entries whose directory is missing are removed from the registry.
_Avoid_: Workspace store, database

**Default Workspace Directory**:
The directory in which new **ARK Workspaces** are created under their own subdirectory unless the user picks another folder. It lives in the **OS Config** and defaults to the `workspaces` directory in ARK's user data directory.
_Avoid_: Root folder, workspace path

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

# Keep @ark/shape a framework-agnostic data layer

`@ark/shape` owns **Shape** definitions, validation, **Note** persistence, querying and search as a TypeScript library. It ships no React components and no HTTP routes; applications such as the playground provide UI and transport.

## Consequences

- The package has no dependency on `@ark/ui`, React or a server framework.
- Front-end schema authoring and note editing consume the package through its public TypeScript API.

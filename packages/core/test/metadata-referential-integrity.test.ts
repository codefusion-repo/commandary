import { describe, expect, it } from "vitest";

import {
  createMetadataReferenceIndex,
  defineBaselineEnvironment,
  defineCommand,
  defineCommandLibrary,
  defineCustomEnvironment,
  defineEnvironmentSource,
  defineTag,
  defineWorkspace,
  findMetadataDeleteBlockers,
  validateMetadataReferentialIntegrity,
} from "@commandary/core";
import type {
  CommandLibrary,
  EnvironmentMetadata,
  EnvironmentSource,
  MetadataReferenceTargetKind,
  MetadataReferentialIntegrityIssueCode,
  Tag,
} from "@commandary/core";

describe("metadata referential integrity", () => {
  it("passes for valid command metadata references and builds normalized indexes", () => {
    const library = buildReferencedLibrary();
    const result = validateMetadataReferentialIntegrity(library);
    const indexResult = createMetadataReferenceIndex(library);

    expect(result).toMatchObject({
      valid: true,
      issues: [],
    });
    expect(indexResult.valid).toBe(true);
    expect(indexResult.index.workspaces.byId["workspace:api"]?.[0]).toEqual(
      expect.objectContaining({
        targetKind: "workspace",
        metadataId: "workspace:api",
        path: "$.workspaces[0]",
      }),
    );
    expect(indexResult.index.tags.byId["tag:deploy"]?.[0]).toEqual(
      expect.objectContaining({
        targetKind: "tag",
        metadataId: "tag:deploy",
      }),
    );
    expect(
      indexResult.index.environments.byId["environment:production"]?.[0],
    ).toEqual(
      expect.objectContaining({
        targetKind: "environment",
        metadataId: "environment:production",
      }),
    );
    expect(
      indexResult.index.environmentSources.byId["source:manual"]?.[0],
    ).toEqual(
      expect.objectContaining({
        targetKind: "environment-source",
        metadataId: "source:manual",
      }),
    );
  });

  it("detects missing command metadata references safely", () => {
    const cases: readonly {
      readonly library: CommandLibrary;
      readonly code: MetadataReferentialIntegrityIssueCode;
      readonly metadataId: string;
      readonly path: string;
    }[] = [
      {
        library: { ...buildReferencedLibrary(), workspaces: [] },
        code: "metadata_reference.workspace.missing",
        metadataId: "workspace:api",
        path: "$.commands[0].workspace.workspaceId",
      },
      {
        library: { ...buildReferencedLibrary(), tags: [] },
        code: "metadata_reference.tag.missing",
        metadataId: "tag:deploy",
        path: "$.commands[0].tags[0].id",
      },
      {
        library: { ...buildReferencedLibrary(), environments: [] },
        code: "metadata_reference.environment.missing",
        metadataId: "environment:production",
        path: "$.commands[0].environment",
      },
      {
        library: { ...buildReferencedLibrary(), environmentSources: [] },
        code: "metadata_reference.environment_source.missing",
        metadataId: "source:manual",
        path: "$.commands[0].environmentSource.id",
      },
    ];

    cases.forEach(({ library, code, metadataId, path }) => {
      const result = validateMetadataReferentialIntegrity(library);

      expect(result.valid).toBe(false);
      expect(result.issues).toEqual([
        expect.objectContaining({
          code,
          metadataId,
          commandId: "command:deploy",
          path,
        }),
      ]);
      expect(result.issues[0]?.message).toContain(metadataId);
      expect(result.issues[0]?.message).not.toContain("pnpm deploy");
    });
  });

  it("detects duplicate normalized metadata ids in all metadata collections", () => {
    const cases: readonly {
      readonly library: CommandLibrary;
      readonly code: MetadataReferentialIntegrityIssueCode;
      readonly metadataId: string;
    }[] = [
      {
        library: buildLibraryWithMetadata({
          workspaces: [
            defineWorkspace({ id: "workspace:api", name: "API" }),
            defineWorkspace({ id: " Workspace:API ", name: "API duplicate" }),
          ],
        }),
        code: "metadata_reference.workspace.duplicate",
        metadataId: "workspace:api",
      },
      {
        library: buildLibraryWithMetadata({
          tags: [
            defineTag({ id: "tag:deploy", label: "Deploy" }),
            defineTag({ id: " Tag:Deploy ", label: "Deploy duplicate" }),
          ],
        }),
        code: "metadata_reference.tag.duplicate",
        metadataId: "tag:deploy",
      },
      {
        library: buildLibraryWithMetadata({
          environments: [
            defineBaselineEnvironment("production"),
            {
              kind: "baseline",
              name: " Production ",
            } as unknown as EnvironmentMetadata,
          ],
        }),
        code: "metadata_reference.environment.duplicate",
        metadataId: "environment:production",
      },
      {
        library: buildLibraryWithMetadata({
          environmentSources: [
            defineEnvironmentSource({
              id: "source:manual",
              kind: "user-provided",
            }),
            {
              id: " Source:Manual ",
              kind: "custom",
              label: "Different label",
            } as unknown as EnvironmentSource,
          ],
        }),
        code: "metadata_reference.environment_source.duplicate",
        metadataId: "source:manual",
      },
    ];

    cases.forEach(({ library, code, metadataId }) => {
      const result = validateMetadataReferentialIntegrity(library);

      expect(result.valid).toBe(false);
      expect(result.issues).toEqual([
        expect.objectContaining({
          code,
          metadataId,
          firstPath: expect.stringMatching(/^\$\./u),
          relatedPaths: expect.arrayContaining([
            expect.stringMatching(/^\$\./u),
          ]),
        }),
      ]);
      expect(result.issues[0]?.message).toContain(metadataId);
    });
  });

  it("matches baseline and custom environment references by canonical environment id", () => {
    const productionCommand = defineCommand({
      id: "command:deploy-prod",
      title: "Deploy production",
      commandTemplate: "pnpm deploy production",
      environment: {
        kind: "baseline",
        name: " Production ",
      } as unknown as EnvironmentMetadata,
    });
    const qaCommand = defineCommand({
      id: "command:deploy-qa",
      title: "Deploy QA",
      commandTemplate: "pnpm deploy qa",
      environment: {
        kind: "custom",
        id: " Environment:QA-Review ",
        name: "QA Review",
      } as unknown as EnvironmentMetadata,
    });
    const library = buildLibraryWithMetadata({
      commands: [productionCommand, qaCommand],
      environments: [
        defineBaselineEnvironment("production"),
        defineCustomEnvironment("QA Review", { id: "environment:qa-review" }),
      ],
    });

    expect(validateMetadataReferentialIntegrity(library)).toMatchObject({
      valid: true,
      issues: [],
    });
  });

  it("matches environment source references by source id, not labels or descriptions", () => {
    const command = defineCommand({
      id: "command:manual-source",
      title: "Manual source",
      commandTemplate: "pnpm deploy",
      environmentSource: {
        id: " Source:Manual ",
        kind: "custom",
        label: "Different command label",
        description: "Command-side source description.",
      } as unknown as EnvironmentSource,
    });
    const library = buildLibraryWithMetadata({
      commands: [command],
      environmentSources: [
        defineEnvironmentSource({
          id: "source:manual",
          kind: "user-provided",
          label: "Library label",
          description: "Library-side source description.",
        }),
      ],
    });

    expect(validateMetadataReferentialIntegrity(library)).toMatchObject({
      valid: true,
      issues: [],
    });
  });

  it("finds delete blockers for referenced metadata targets", () => {
    const library = buildReferencedLibrary();
    const cases: readonly {
      readonly targetKind: MetadataReferenceTargetKind;
      readonly targetId: string;
      readonly code: MetadataReferentialIntegrityIssueCode;
      readonly path: string;
      readonly metadataId: string;
    }[] = [
      {
        targetKind: "workspace",
        targetId: " Workspace:API ",
        code: "metadata_delete.workspace.referenced",
        path: "$.commands[0].workspace.workspaceId",
        metadataId: "workspace:api",
      },
      {
        targetKind: "tag",
        targetId: " Tag:Deploy ",
        code: "metadata_delete.tag.referenced",
        path: "$.commands[0].tags[0].id",
        metadataId: "tag:deploy",
      },
      {
        targetKind: "environment",
        targetId: "production",
        code: "metadata_delete.environment.referenced",
        path: "$.commands[0].environment",
        metadataId: "environment:production",
      },
      {
        targetKind: "environment-source",
        targetId: " Source:Manual ",
        code: "metadata_delete.environment_source.referenced",
        path: "$.commands[0].environmentSource.id",
        metadataId: "source:manual",
      },
    ];

    cases.forEach(({ targetKind, targetId, code, path, metadataId }) => {
      const result = findMetadataDeleteBlockers({
        library,
        targetKind,
        targetId,
      });

      expect(result).toMatchObject({
        valid: true,
        blocked: true,
        target: {
          targetKind,
          metadataId,
        },
        blockers: [
          {
            targetKind,
            metadataId,
            path,
            commandId: "command:deploy",
          },
        ],
        issues: [
          expect.objectContaining({
            code,
            metadataId,
            path,
            commandId: "command:deploy",
          }),
        ],
      });
    });
  });

  it("returns no delete blockers when the target metadata is unreferenced", () => {
    const library = {
      ...buildReferencedLibrary(),
      tags: [
        ...buildReferencedLibrary().tags,
        defineTag({ id: "tag:unused", label: "Unused" }),
      ],
    };

    expect(
      findMetadataDeleteBlockers({
        library,
        targetKind: "tag",
        targetId: "tag:unused",
      }),
    ).toMatchObject({
      valid: true,
      blocked: false,
      blockers: [],
      issues: [],
      target: {
        targetKind: "tag",
        metadataId: "tag:unused",
      },
    });
  });

  it("does not mutate library input while validating or finding blockers", () => {
    const library = buildReferencedLibrary();
    const before = JSON.stringify(library);

    validateMetadataReferentialIntegrity(library);
    findMetadataDeleteBlockers({
      library,
      targetKind: "workspace",
      targetId: "workspace:api",
    });

    expect(JSON.stringify(library)).toBe(before);
  });

  it("does not throw for normal validation failures", () => {
    expect(() => validateMetadataReferentialIntegrity(null)).not.toThrow();
    expect(() =>
      findMetadataDeleteBlockers({
        library: null,
        targetKind: "workspace",
        targetId: "tag:not-workspace",
      }),
    ).not.toThrow();

    expect(validateMetadataReferentialIntegrity(null)).toMatchObject({
      valid: false,
      issues: [
        expect.objectContaining({
          code: "metadata_reference.library.invalid",
          path: "$",
        }),
      ],
    });
    expect(
      findMetadataDeleteBlockers({
        library: buildReferencedLibrary(),
        targetKind: "workspace",
        targetId: "tag:not-workspace",
      }),
    ).toMatchObject({
      valid: false,
      blocked: false,
      issues: [
        expect.objectContaining({
          code: "metadata_delete.target.invalid",
          path: "$.targetId",
        }),
      ],
    });
  });

  it("keeps messages safe and excludes command templates, raw JSON, and unsafe command ids", () => {
    const unsafeCommand = defineCommand({
      id: '{"token":"SHOULD_NOT_APPEAR"}',
      title: "Unsafe id command",
      commandTemplate: "pnpm deploy --token SHOULD_NOT_APPEAR",
      tags: [
        {
          id: "tag:missing",
          label: "Missing",
        },
      ],
    });
    const library = buildLibraryWithMetadata({
      commands: [unsafeCommand],
      tags: [],
    });
    const result = validateMetadataReferentialIntegrity(library);

    expect(result.valid).toBe(false);
    result.issues.forEach((issue) => {
      expect(issue.message).not.toContain("SHOULD_NOT_APPEAR");
      expect(issue.message).not.toContain("pnpm deploy");
      expect(issue.message).not.toContain("{");
      expect(issue).not.toHaveProperty("commandId");
    });
  });

  it("keeps referential integrity helpers adapter-neutral", () => {
    const helperSource = [
      createMetadataReferenceIndex,
      validateMetadataReferentialIntegrity,
      findMetadataDeleteBlockers,
    ]
      .map((helper) => helper.toString())
      .join("\n");

    expect(helperSource).not.toContain("apps/cli");
    expect(helperSource).not.toContain("packages/storage-node");
    expect(helperSource).not.toContain("node:fs");
    expect(helperSource).not.toContain("process.env");
    expect(helperSource).not.toContain("child_process");
    expect(helperSource).not.toContain("clipboard");
    expect(helperSource).not.toContain("OpenAPI");
    expect(helperSource).not.toContain("apps/desktop");
  });
});

function buildReferencedLibrary(): CommandLibrary {
  const workspace = defineWorkspace({
    id: "workspace:api",
    name: "API",
  });
  const tag = defineTag({ id: "tag:deploy", label: "Deploy" });
  const environment = defineBaselineEnvironment("production");
  const environmentSource = defineEnvironmentSource({
    id: "source:manual",
    kind: "user-provided",
    label: "Manual values",
  });
  const command = defineCommand({
    id: "command:deploy",
    title: "Deploy",
    commandTemplate: "pnpm deploy",
    workspace: {
      workspaceId: " Workspace:API ",
    },
    tags: [
      {
        id: " Tag:Deploy ",
        label: " Deploy ",
      },
    ],
    environment: {
      kind: "baseline",
      name: " Production ",
    } as unknown as EnvironmentMetadata,
    environmentSource: {
      id: " Source:Manual ",
      kind: " USER-PROVIDED ",
      label: "Manual runtime source",
    } as unknown as EnvironmentSource,
  });

  return defineCommandLibrary({
    id: "library:metadata",
    name: "Metadata library",
    commands: [command],
    workspaces: [workspace],
    tags: [tag],
    environments: [environment],
    environmentSources: [environmentSource],
  });
}

function buildLibraryWithMetadata(input: {
  readonly commands?: CommandLibrary["commands"];
  readonly workspaces?: CommandLibrary["workspaces"];
  readonly tags?: readonly Tag[];
  readonly environments?: CommandLibrary["environments"];
  readonly environmentSources?: CommandLibrary["environmentSources"];
}): CommandLibrary {
  return defineCommandLibrary({
    id: "library:metadata",
    name: "Metadata library",
    commands: input.commands ?? [],
    workspaces: input.workspaces ?? [],
    tags: input.tags ?? [],
    environments: input.environments ?? [],
    environmentSources: input.environmentSources ?? [],
  });
}

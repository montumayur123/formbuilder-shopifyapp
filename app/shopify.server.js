import "@shopify/shopify-app-react-router/adapters/node";
import {
  ApiVersion,
  AppDistribution,
  shopifyApp,
} from "@shopify/shopify-app-react-router/server";
import { PrismaSessionStorage } from "@shopify/shopify-app-session-storage-prisma";
import prisma from "./db.server";

const shopify = shopifyApp({
  apiKey: process.env.SHOPIFY_API_KEY,
  apiSecretKey: process.env.SHOPIFY_API_SECRET || "",
  apiVersion: ApiVersion.October25,
  scopes: process.env.SCOPES?.split(","),
  appUrl: process.env.SHOPIFY_APP_URL || "",
  authPathPrefix: "/auth",
  sessionStorage: new PrismaSessionStorage(prisma),
  distribution: AppDistribution.AppStore,
  future: {
    expiringOfflineAccessTokens: true,
  },
  // ── Runs once after install / re-auth ──────────────────────
  hooks: {
    afterAuth: async ({ admin }) => {
      await setupMetaobjectDefinitions(admin);
    },
  },

  ...(process.env.SHOP_CUSTOM_DOMAIN
    ? { customShopDomains: [process.env.SHOP_CUSTOM_DOMAIN] }
    : {}),
});

export default shopify;
export const apiVersion = ApiVersion.October25;
export const addDocumentResponseHeaders = shopify.addDocumentResponseHeaders;
export const authenticate = shopify.authenticate;
export const unauthenticated = shopify.unauthenticated;
export const login = shopify.login;
export const registerWebhooks = shopify.registerWebhooks;
export const sessionStorage = shopify.sessionStorage;

// ── Setup function ────────────────────────────────────────────
async function setupMetaobjectDefinitions(admin) {
  await createDefinitionIfNotExists(admin, {
    name: "Form Builder",
    type: "form_builder",
    displayNameKey: "title",
    fieldDefinitions: [
      { name: "Title",       key: "title",       type: "single_line_text_field" },
      { name: "Form Handle", key: "form_handle", type: "single_line_text_field" },
      { name: "Schema",      key: "schema",      type: "json" }
    ]
  });

  await createDefinitionIfNotExists(admin, {
    name: "Form Submission",
    type: "form_submission",
    displayNameKey: "form_handle",
    fieldDefinitions: [
      { name: "Form Handle",    key: "form_handle",    type: "single_line_text_field" },
      { name: "Submitted At",   key: "submitted_at",   type: "date_time" },
      { name: "Data",           key: "data",           type: "json" },
      { name: "Customer Email", key: "customer_email", type: "single_line_text_field" }
    ]
  });
}

async function createDefinitionIfNotExists(admin, definition) {
  // 1. Check if it already exists
  const checkRes = await admin.graphql(`
    {
      metaobjectDefinitionByType(type: "${definition.type}") {
        id
      }
    }
  `);

  const checkData = await checkRes.json();

  // 2. Already exists — skip
  if (checkData.data?.metaobjectDefinitionByType?.id) {
    console.log(`✓ Metaobject definition already exists: ${definition.type}`);
    return;
  }

  // 3. Create it
  const fieldDefs = definition.fieldDefinitions
    .map(f => `{ name: "${f.name}", key: "${f.key}", type: "${f.type}" }`)
    .join(", ");

  const createRes = await admin.graphql(`
    mutation {
      metaobjectDefinitionCreate(definition: {
        name: "${definition.name}",
        type: "${definition.type}",
        displayNameKey: "${definition.displayNameKey}",
        fieldDefinitions: [${fieldDefs}]
      }) {
        metaobjectDefinition { id }
        userErrors { message }
      }
    }
  `);

  const createData = await createRes.json();
  const errors = createData.data?.metaobjectDefinitionCreate?.userErrors;

  if (errors?.length) {
    console.error(`✗ Failed to create ${definition.type}:`, errors);
  } else {
    console.log(`✓ Created metaobject definition: ${definition.type}`);
  }
}
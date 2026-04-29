import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`
    mutation {
      metaobjectDefinitionCreate(definition: {
        name: "Form Builder",
        type: "form_builder",
        displayNameKey: "title",
        fieldDefinitions: [
          { name: "Title", key: "title", type: "single_line_text_field" },
          { name: "Form Handle", key: "form_handle", type: "single_line_text_field" },
          { name: "Schema", key: "schema", type: "json" }
        ]
      }) {
        metaobjectDefinition { id }
        userErrors { message }
      }
    }
  `);

  const data = await response.json();
  console.log("SETUP RESULT:", data);

  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" }
  });
};
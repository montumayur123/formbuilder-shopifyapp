// app/routes/app.setup-submissions.jsx
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`
    mutation {
      metaobjectDefinitionCreate(definition: {
        name: "Form Submission",
        type: "form_submission",
        displayNameKey: "form_handle",
        fieldDefinitions: [
          { name: "Form Handle", key: "form_handle", type: "single_line_text_field" },
          { name: "Submitted At", key: "submitted_at", type: "date_time" },
          { name: "Data", key: "data", type: "json" },
          { name: "Customer Email", key: "customer_email", type: "single_line_text_field" }
        ]
      }) {
        metaobjectDefinition { id }
        userErrors { message }
      }
    }
  `);

  const data = await response.json();
  console.log("SUBMISSION SETUP RESULT:", data);

  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" }
  });
};
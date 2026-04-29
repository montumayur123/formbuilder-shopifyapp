// app/routes/api.submit-form.jsx
import { authenticate } from "../shopify.server";

export const action = async ({ request }) => {
  const { admin } = await authenticate.public.appProxy(request);

  const body = await request.json();
  const { form_handle, fields } = body;

  if (!form_handle || !fields) {
    return new Response(JSON.stringify({ error: "Missing form_handle or fields" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }

  // Extract email if present in submitted fields
  const customerEmail =
    fields.email || fields.Email || fields.customer_email || "";

  const submittedAt = new Date().toISOString();

  const response = await admin.graphql(`
    mutation CreateSubmission($fields: [MetaobjectFieldInput!]!) {
      metaobjectCreate(metaobject: {
        type: "form_submission",
        fields: $fields
      }) {
        metaobject { id handle }
        userErrors { field message }
      }
    }
  `, {
    variables: {
      fields: [
        { key: "form_handle", value: form_handle },
        { key: "submitted_at", value: submittedAt },
        { key: "data", value: JSON.stringify(fields) },
        { key: "customer_email", value: customerEmail }
      ]
    }
  });

  const data = await response.json();
  const errors = data.data?.metaobjectCreate?.userErrors;

  if (errors?.length > 0) {
    return new Response(JSON.stringify({ error: errors }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }

  return new Response(JSON.stringify({ success: true }), {
    headers: { "Content-Type": "application/json" }
  });
};
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.public.appProxy(request);

  const url = new URL(request.url);
  const handle = url.searchParams.get("handle");

  const response = await admin.graphql(`
    {
      metaobjects(type: "form_builder", first: 50) {
        edges {
          node {
            fields { key value }
          }
        }
      }
    }
  `);

  const data = await response.json();

  const forms = data.data.metaobjects.edges.map(edge => {
    const obj = {};
    edge.node.fields.forEach(f => obj[f.key] = f.value);

    try {
      obj.fields = obj.schema ? JSON.parse(obj.schema) : [];
    } catch {
      obj.fields = [];
    }

    return obj;
  });

  // 👉 return single OR all
  if (handle) {
    const form = forms.find(f => f.form_handle === handle);
    return new Response(JSON.stringify(form || {}), {
      headers: { "Content-Type": "application/json" }
    });
  }

  return new Response(JSON.stringify(forms), {
    headers: { "Content-Type": "application/json" }
  });
};
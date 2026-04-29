import { useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";

// ── Loader ──────────────────────────────────────────────────────
export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`
    {
      metaobjects(type: "form_submission", first: 250) {
        edges {
          node {
            id
            updatedAt
            fields { key value }
          }
        }
      }
    }
  `);

  const data = await response.json();

  const submissions = data.data.metaobjects.edges.map(edge => {
    const obj = { id: edge.node.id, updatedAt: edge.node.updatedAt };
    edge.node.fields.forEach(f => obj[f.key] = f.value);
    try {
      obj.parsedData = obj.data ? JSON.parse(obj.data) : {};
    } catch {
      obj.parsedData = {};
    }
    return obj;
  });

  // newest first
  submissions.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

  return new Response(JSON.stringify(submissions), {
    headers: { "Content-Type": "application/json" }
  });
};

// ── Helpers ─────────────────────────────────────────────────────
function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

// ── Component ───────────────────────────────────────────────────
export default function SubmissionsPage() {
  const submissions = useLoaderData();

  return (
    <s-page heading="Form Submissions">
      <s-section heading={`${submissions.length} submission${submissions.length !== 1 ? "s" : ""}`}>

        {submissions.length === 0 ? (
          <s-box border="dashed" borderRadius="base" padding="loose">
            <s-text tone="subdued">No submissions yet.</s-text>
          </s-box>
        ) : (
          submissions.map(sub => (
            <s-box key={sub.id} border="base" borderRadius="base" padding="base">
              <s-stack direction="block" gap="small">

                {/* Header row */}
                <s-stack direction="inline" alignment="center" gap="base">
                  <s-stack direction="block" gap="extraSmall" style={{ flex: 1 }}>
                    <s-text variant="headingMd">
                      {sub.form_handle || "Unknown Form"}
                    </s-text>
                    <s-text tone="subdued">
                      {sub.customer_email
                        ? `${sub.customer_email} · `
                        : ""}
                      {formatDate(sub.submitted_at || sub.updatedAt)}
                    </s-text>
                  </s-stack>
                  <s-badge tone="info">{sub.form_handle}</s-badge>
                </s-stack>

                <s-divider />

                {/* Submitted field values */}
                {Object.entries(sub.parsedData).length === 0 ? (
                  <s-text tone="subdued">No data recorded.</s-text>
                ) : (
                  <s-stack direction="block" gap="small">
                    {Object.entries(sub.parsedData).map(([key, value]) => (
                      <s-stack key={key} direction="inline" gap="base" alignment="start">
                        <s-text
                          variant="headingSm"
                          style={{ minWidth: "160px", textTransform: "capitalize" }}
                        >
                          {key.replace(/_/g, " ")}
                        </s-text>
                        <s-text>{value || "—"}</s-text>
                      </s-stack>
                    ))}
                  </s-stack>
                )}

              </s-stack>
            </s-box>
          ))
        )}

      </s-section>
    </s-page>
  );
}
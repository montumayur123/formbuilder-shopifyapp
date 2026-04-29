import { useState } from "react";
import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";

const FIELD_TYPES = ["text", "email", "textarea", "radio", "checkbox"];

// ── Loader ──────────────────────────────────────────────────────
export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`
    {
      metaobjects(type: "form_builder", first: 50) {
        edges {
          node {
            id
            fields { key value }
          }
        }
      }
    }
  `);

  const data = await response.json();

  const forms = data.data.metaobjects.edges.map(edge => {
    const obj = { id: edge.node.id };
    edge.node.fields.forEach(f => obj[f.key] = f.value);
    try {
      obj.fields = obj.schema ? JSON.parse(obj.schema) : [];
    } catch {
      obj.fields = [];
    }
    return obj;
  });

  return new Response(JSON.stringify(forms), {
    headers: { "Content-Type": "application/json" }
  });
};

// ── Action ──────────────────────────────────────────────────────
export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const id = formData.get("id");
  const title = formData.get("title");
  const schema = formData.get("schema");
  const handle = title.toLowerCase().trim().replace(/\s+/g, "-");

  const response = await admin.graphql(`
    mutation updateForm($id: ID!, $metaobject: MetaobjectUpdateInput!) {
      metaobjectUpdate(id: $id, metaobject: $metaobject) {
        metaobject { id }
        userErrors { field message }
      }
    }
  `, {
    variables: {
      id,
      metaobject: {
        fields: [
          { key: "title", value: title },
          { key: "form_handle", value: handle },
          { key: "schema", value: schema }
        ]
      }
    }
  });

  const result = await response.json();
  const errors = result.data.metaobjectUpdate.userErrors;

  return new Response(JSON.stringify({ success: !errors.length, errors }), {
    headers: { "Content-Type": "application/json" }
  });
};

// ── Component ───────────────────────────────────────────────────
export default function AdditionalPage() {
  const forms = useLoaderData();
  const fetcher = useFetcher();

  const [selectedForm, setSelectedForm] = useState(null);
  const [fields, setFields] = useState([]);
  const [formTitle, setFormTitle] = useState("");

  const openEdit = (form) => {
    setSelectedForm(form);
    setFormTitle(form.title);
    setFields(form.fields.map((f, i) => ({ ...f, id: f.id || Date.now() + i })));
  };

  const closeEdit = () => {
    setSelectedForm(null);
    setFields([]);
    setFormTitle("");
  };

  const addField = (type) => {
    setFields(prev => [...prev, {
      id: Date.now(),
      type,
      label: `${type.charAt(0).toUpperCase() + type.slice(1)} field`,
      name: `${type}_${fields.length}`,
      options: ["radio", "checkbox"].includes(type) ? ["Option 1", "Option 2"] : []
    }]);
  };

  const updateFieldLabel = (index, value) => {
    const updated = [...fields];
    updated[index].label = value;
    setFields(updated);
  };

  const updateFieldOption = (fieldIndex, optionIndex, value) => {
    const updated = [...fields];
    updated[fieldIndex].options[optionIndex] = value;
    setFields(updated);
  };

  const addOption = (fieldIndex) => {
    const updated = [...fields];
    updated[fieldIndex].options.push(`Option ${updated[fieldIndex].options.length + 1}`);
    setFields(updated);
  };

  const removeField = (index) => {
    setFields(fields.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    const fd = new FormData();
    fd.append("id", selectedForm.id);
    fd.append("title", formTitle);
    fd.append("schema", JSON.stringify(fields));
    fetcher.submit(fd, { method: "post" });
  };

  // ── List view ──────────────────────────────────────────────
  if (!selectedForm) {
    return (
      <s-page heading="Saved Forms">
        <s-section heading="Your Forms">
          {forms.length === 0 ? (
            <s-paragraph>No forms found. Create one from the Form Builder page.</s-paragraph>
          ) : (
            forms.map(form => (
              <s-box key={form.id} border="base" borderRadius="base" padding="base">
                <s-stack direction="inline" alignment="center" gap="base">
                  <s-stack direction="block" gap="extraSmall" style={{ flex: 1 }}>
                    <s-text variant="headingMd">{form.title}</s-text>
                    <s-text tone="subdued">
                      Handle: {form.form_handle} · {form.fields.length} field{form.fields.length !== 1 ? "s" : ""}
                    </s-text>
                  </s-stack>
                  <s-button variant="primary" onClick={() => openEdit(form)}>
                    Edit
                  </s-button>
                </s-stack>
              </s-box>
            ))
          )}
        </s-section>
      </s-page>
    );
  }

  // ── Edit view ──────────────────────────────────────────────
  return (
    <s-page heading={`Editing: ${selectedForm.title}`}>
      <s-section>
        <s-stack direction="inline" gap="base" alignment="start">

          {/* Sidebar */}
          <div style={{ minWidth: "180px" }}>
            <s-stack direction="block" gap="small">
              <s-text variant="headingMd">Add Fields</s-text>
              {FIELD_TYPES.map(type => (
                <s-button key={type} onClick={() => addField(type)}>
                  + {type.charAt(0).toUpperCase() + type.slice(1)}
                </s-button>
              ))}
              <s-divider />
              <s-button onClick={closeEdit}>← Back to Forms</s-button>
            </s-stack>
          </div>

          <s-divider orientation="vertical" />

          {/* Editor */}
          <s-stack direction="block" gap="base" style={{ flex: 1 }}>
            <s-text-field
              label="Form title"
              value={formTitle}
              onInput={(e) => setFormTitle(e.target.value)}
            />

            {fields.map((field, index) => (
              <s-box key={field.id} border="base" borderRadius="base" padding="base">
                <s-stack direction="block" gap="small">
                  <s-badge tone="info">{field.type}</s-badge>

                  <s-text-field
                    label="Field label"
                    value={field.label}
                    onInput={(e) => updateFieldLabel(index, e.target.value)}
                  />

                  {["radio", "checkbox"].includes(field.type) && (
                    <s-stack direction="block" gap="small">
                      {field.options.map((opt, i) => (
                        <s-text-field
                          key={i}
                          label={`Option ${i + 1}`}
                          value={opt}
                          onInput={(e) => updateFieldOption(index, i, e.target.value)}
                        />
                      ))}
                      <s-button variant="tertiary" onClick={() => addOption(index)}>
                        + Add option
                      </s-button>
                    </s-stack>
                  )}

                  {["text", "email"].includes(field.type) && (
                    <s-text-field label={field.label} type={field.type} disabled />
                  )}

                  {field.type === "textarea" && (
                    <s-text-field label={field.label} multiline disabled />
                  )}

                  <s-button variant="critical" tone="critical" onClick={() => removeField(index)}>
                    Remove
                  </s-button>
                </s-stack>
              </s-box>
            ))}

            {fields.length === 0 && (
              <s-box border="dashed" borderRadius="base" padding="loose">
                <s-text tone="subdued">No fields. Use the sidebar to add fields.</s-text>
              </s-box>
            )}

            <s-divider />

            <s-stack direction="inline" gap="base">
              <s-button
                variant="primary"
                onClick={handleSave}
                loading={fetcher.state === "submitting"}
              >
                {fetcher.state === "submitting" ? "Saving…" : "Save Changes"}
              </s-button>
              <s-button onClick={closeEdit}>Cancel</s-button>
            </s-stack>

            {fetcher.data?.success && (
              <s-text tone="success">✓ Form saved successfully.</s-text>
            )}
            {fetcher.data?.errors?.length > 0 && (
              <s-text tone="critical">Error: {fetcher.data.errors[0].message}</s-text>
            )}

          </s-stack>
        </s-stack>
      </s-section>
    </s-page>
  );
}
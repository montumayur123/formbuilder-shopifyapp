import { useState } from "react";
import { Form } from "react-router";
import { authenticate } from "../shopify.server";

const FIELD_TYPES = ["text", "email", "textarea", "radio", "checkbox"];

export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const title = formData.get("title");
  const schema = formData.get("schema");
  const handle = title
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-");

  const parsedSchema = JSON.parse(schema);

  const mutation = `
    mutation createForm($metaobject: MetaobjectCreateInput!) {
      metaobjectCreate(metaobject: $metaobject) {
        metaobject { id }
        userErrors { field message }
      }
    }
  `;

  const variables = {
    metaobject: {
      type: "form_builder",
      fields: [
        { key: "title", value: title },
        { key: "form_handle", value: handle },
        { key: "schema", value: JSON.stringify(parsedSchema) }
      ]
    }
  };

  const response = await admin.graphql(mutation, { variables });
  const result = await response.json();
  console.log("CREATE RESULT:", JSON.stringify(result, null, 2));

  if (result.data.metaobjectCreate.userErrors.length) {
    console.error("ERRORS:", result.data.metaobjectCreate.userErrors);
  }

  return new Response(JSON.stringify({ success: true }), {
    headers: { "Content-Type": "application/json" }
  });
};

export default function FormBuilder() {
  const [fields, setFields] = useState([]);
  const [formTitle, setFormTitle] = useState("");

  const addField = (type) => {
    const newField = {
      id: Date.now(),
      type,
      label: `${type.charAt(0).toUpperCase() + type.slice(1)} field`,
      name: `${type}_${fields.length}`,
      options:
        type === "radio" || type === "checkbox"
          ? ["Option 1", "Option 2"]
          : []
    };
    setFields([...fields, newField]);
  };

  const updateFieldLabel = (index, value) => {
    const updated = [...fields];
    updated[index].label = value;
    setFields(updated);
    alert("field is set");
  };

  const updateFieldOption = (fieldIndex, optionIndex, value) => {
    const updated = [...fields];
    updated[fieldIndex].options[optionIndex] = value;
    setFields(updated);
    alert("field is updated");
  };

  const addOption = (fieldIndex) => {
    const updated = [...fields];
    updated[fieldIndex].options.push(`Option ${updated[fieldIndex].options.length + 1}`);
    setFields(updated);
  };

  const removeField = (index) => {
    setFields(fields.filter((_, i) => i !== index));
  };

  return (
    <s-page heading="Store analytics" inline-size="large">
    <s-stack direction="inline" gap="base" alignment="start">

      {/* Sidebar: Field Type Buttons */}
      <div style={{ minWidth: "180px" }}>
        <s-stack direction="block" gap="small">
          <s-text variant="headingMd">Add Fields</s-text>
          {FIELD_TYPES.map((type) => (
            <s-button key={type} onClick={() => addField(type)}>
              + {type.charAt(0).toUpperCase() + type.slice(1)}
            </s-button>
          ))}
        </s-stack>
      </div>

      <s-divider orientation="vertical" />

      {/* Main Builder Area */}
      <s-stack direction="block" gap="base" style={{ flex: 1 }}>
        <s-text variant="headingLg">Form Builder</s-text>

        {/* Render each added field */}
        {fields.map((field, index) => (
          <s-box
            key={field.id}
            border="base"
            borderRadius="base"
            padding="base"
          >
            <s-stack direction="block" gap="small">

              {/* Field label editor */}
              <s-text-field
                label="Field label"
                value={field.label}
                onInput={(e) => updateFieldLabel(index, e.target.value)}
              />

              <s-badge tone="info">{field.type}</s-badge>

              {/* Checkbox field preview */}
              {field.type === "checkbox" && (
                <s-stack gap="small">
                  {field.options.map((opt, i) => (
                    <s-stack key={i} direction="inline" gap="small" alignment="center">
                      <s-checkbox label={opt} />
                      <s-text-field
                        label={`Option ${i + 1}`}
                        value={opt}
                        onInput={(e) => updateFieldOption(index, i, e.target.value)}
                      />
                    </s-stack>
                  ))}
                  <s-button variant="tertiary" onClick={() => addOption(index)}>
                    + Add option
                  </s-button>
                </s-stack>
              )}

              {/* Radio field preview */}
              {field.type === "radio" && (
                <s-stack gap="small">
                  <s-choice-list label={field.label} name={field.name}>
                    {field.options.map((opt, i) => (
                      <s-choice key={i} value={`option_${i}`}>
                        {opt}
                      </s-choice>
                    ))}
                  </s-choice-list>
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

              {/* Text / Email preview */}
              {(field.type === "text" || field.type === "email") && (
                <s-text-field
                  label={field.label}
                  type={field.type}
                  disabled
                />
              )}

              {/* Textarea preview */}
              {field.type === "textarea" && (
                <s-text-field
                  label={field.label}
                  multiline
                  disabled
                />
              )}

              <s-stack direction="inline" gap="small">
                <s-button
                  variant="critical"
                  tone="critical"
                  onClick={() => removeField(index)}
                >
                  Remove
                </s-button>
              </s-stack>

            </s-stack>
          </s-box>
        ))}

        {fields.length === 0 && (
          <s-box border="dashed" borderRadius="base" padding="loose">
            <s-text tone="subdued">No fields added yet. Use the sidebar to add fields.</s-text>
          </s-box>
        )}

        <s-divider />

        {/* Save Form */}
        <s-form>
          <s-stack direction="block" gap="base">
            <s-text-field
              label="Form title"
              name="title"
              required
              value={formTitle}
              onInput={(e) => setFormTitle(e.target.value)}
            />
            {/* Hidden schema field — submitted via native form */}
            <Form method="post">
              <input type="hidden" name="title" value={formTitle} />
              <input
                type="hidden"
                name="schema"
                value={JSON.stringify(fields)}
              />
              <s-stack direction="inline" gap="base">
                <s-button variant="primary" type="submit">
                  Save Form
                </s-button>
                <s-button
                  type="reset"
                  onClick={() => {
                    setFields([]);
                    setFormTitle("");
                  }}
                >
                  Reset
                </s-button>
              </s-stack>
            </Form>
          </s-stack>
        </s-form>

      </s-stack>
    </s-stack>
    </s-page>
  );
}

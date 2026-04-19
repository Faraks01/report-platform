import { useEffect } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  Radio,
  DatePicker,
  Button,
  Space,
  Typography,
} from 'antd';
import type { ReportTypeDto, GenerateReportPayload } from '../types';

const { Text } = Typography;

interface Props {
  report: ReportTypeDto | null;
  open: boolean;
  onClose: () => void;
  onGenerate: (payload: GenerateReportPayload) => void;
  loading: boolean;
}

function isDateField(name: string, schema: { type: string; format?: string }): boolean {
  return (
    schema.type === 'string' &&
    (name.toLowerCase().includes('date') || schema.format === 'date')
  );
}

export function GenerateModal({ report, open, onClose, onGenerate, loading }: Props) {
  const [form] = Form.useForm();

  useEffect(() => {
    if (open && report) {
      form.resetFields();
      form.setFieldsValue({
        title: report.displayName,
        format: report.formats[0],
      });
    }
  }, [open, report, form]);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const { title, format, ...rest } = values;

    const parameters: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(rest)) {
      if (value !== undefined && value !== null && value !== '') {
        // dayjs objects from DatePicker → ISO string
        const dayjsVal = value as { isValid?: () => boolean; toISOString?: () => string };
        if (dayjsVal && typeof dayjsVal.isValid === 'function' && dayjsVal.isValid()) {
          parameters[key] = dayjsVal.toISOString ? dayjsVal.toISOString() : String(value);
        } else {
          parameters[key] = value;
        }
      }
    }

    onGenerate({ reportType: report!.name, parameters, format, title: title || undefined });
  };

  const properties = report?.parametersSchema?.properties ?? {};
  const required = report?.parametersSchema?.required ?? [];

  return (
    <Modal
      title={`Generate: ${report?.displayName}`}
      open={open}
      onCancel={onClose}
      footer={null}
      destroyOnClose
      width={520}
    >
      {report && (
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="title" label="Report Title">
            <Input placeholder="Optional custom title" />
          </Form.Item>

          <Form.Item
            name="format"
            label="Format"
            rules={[{ required: true, message: 'Please select a format' }]}
          >
            <Radio.Group>
              {report.formats.map((fmt) => (
                <Radio.Button key={fmt} value={fmt}>
                  {fmt.toUpperCase()}
                </Radio.Button>
              ))}
            </Radio.Group>
          </Form.Item>

          {Object.keys(properties).length > 0 && (
            <>
              <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
                Parameters
              </Text>
              {Object.entries(properties).map(([name, schema]) => {
                const label = schema.title ?? name;
                const isRequired = required.includes(name);

                if (schema.enum && schema.enum.length > 0) {
                  return (
                    <Form.Item
                      key={name}
                      name={name}
                      label={label}
                      rules={isRequired ? [{ required: true, message: `${label} is required` }] : []}
                    >
                      <Select placeholder={`Select ${label}`}>
                        {schema.enum.map((opt: string) => (
                          <Select.Option key={opt} value={opt}>
                            {opt}
                          </Select.Option>
                        ))}
                      </Select>
                    </Form.Item>
                  );
                }

                if (isDateField(name, schema)) {
                  return (
                    <Form.Item
                      key={name}
                      name={name}
                      label={label}
                      rules={isRequired ? [{ required: true, message: `${label} is required` }] : []}
                    >
                      <DatePicker style={{ width: '100%' }} />
                    </Form.Item>
                  );
                }

                return (
                  <Form.Item
                    key={name}
                    name={name}
                    label={label}
                    rules={isRequired ? [{ required: true, message: `${label} is required` }] : []}
                  >
                    <Input placeholder={schema.description ?? label} />
                  </Form.Item>
                );
              })}
            </>
          )}

          <Form.Item style={{ marginBottom: 0, marginTop: 8 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={onClose}>Cancel</Button>
              <Button type="primary" loading={loading} onClick={handleSubmit}>
                Generate
              </Button>
            </Space>
          </Form.Item>
        </Form>
      )}
    </Modal>
  );
}

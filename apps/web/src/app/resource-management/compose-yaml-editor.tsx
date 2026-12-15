import CodeMirror from '@uiw/react-codemirror';
import { yaml } from '@codemirror/lang-yaml';
import { EditorView } from '@codemirror/view';

const extensions = [yaml(), EditorView.contentAttributes.of({ 'aria-label': 'Compose YAML' })];

export default function ComposeYamlEditor({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="compose-yaml-editor">
      <span aria-hidden="true">Compose YAML</span>
      <CodeMirror
        value={value}
        height="16rem"
        theme="dark"
        extensions={extensions}
        editable={!disabled}
        onChange={onChange}
        basicSetup={{ foldGutter: true, highlightActiveLine: true, autocompletion: false }}
      />
    </div>
  );
}

import { Children, isValidElement, type ReactNode } from 'react';
import ReactMarkdown from 'markdown-to-jsx';
import { Light as SyntaxHighlighter } from 'react-syntax-highlighter';
import typescript from 'react-syntax-highlighter/dist/esm/languages/hljs/typescript';

SyntaxHighlighter.registerLanguage('typescript', typescript);

function Heading({ children, id }: { children: ReactNode; id?: string }) {
  // Leave the decorative rocket out of the article title as before.
  const title = Children.map(children, (part, index) =>
    index === 0 && typeof part === 'string' ? part.replace(/^🚀\s*/, '') : part
  );
  return <h1 id={id}>{title}</h1>;
}

// Markdown blocks are <pre><code>, while raw preformatted text can be a string.
function Code({ children }: { children: ReactNode }) {
  if (!isValidElement<{ className?: string; children: string }>(children)) {
    return <pre>{children}</pre>;
  }
  const { className, children: text } = children.props;
  const language = className?.match(/lang-(\w+)/)?.[1] ?? 'typescript';
  return (
    <SyntaxHighlighter language={language} useInlineStyles={false}>
      {text}
    </SyntaxHighlighter>
  );
}

const options = {
  overrides: {
    h1: Heading,
    pre: Code,
    a: { props: { target: '_blank', rel: 'noopener noreferrer' } },
  },
};

export default function Markdown({ children }: { children: string }) {
  return <ReactMarkdown options={options}>{children}</ReactMarkdown>;
}

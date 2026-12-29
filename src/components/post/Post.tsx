import Markdown from 'components/post/Markdown';
import PageLayout from 'components/layout/PageLayout';
import { parseFrontMatter, formatPostDate } from 'components/post/frontMatter';

export default function Post({ text }: { text: string | null }) {
  const { meta, body } = parseFrontMatter(text ?? '');
  return (
    <PageLayout title="Blog">
      <article className="post" aria-busy={text === ''}>
        {text === null && (
          <p role="alert">
            This post failed to load. <a href="">Reload to try again.</a>
          </p>
        )}
        {meta.date && (
          <p className="byline">
            Published on <time dateTime={meta.date}>{formatPostDate(meta.date)}</time>
          </p>
        )}
        {body && <Markdown>{body}</Markdown>}
      </article>
    </PageLayout>
  );
}

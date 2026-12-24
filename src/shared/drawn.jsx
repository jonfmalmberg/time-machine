/* A set of signs from their SVG texts: <Icon n="play" />, in the colour of the words around it. */
export const drawn = RAW => {
  const inner = {};
  return function Icon({ n, class: c, ...rest }) {
    if (!(n in inner)) {
      const m = /<svg[^>]*?(?:viewBox="([^"]+)")?[^>]*>([\s\S]*)<\/svg>/.exec(RAW[n] || '');
      inner[n] = m
        ? { vb: m[1] || '0 0 56 56', html: m[2].replace(/fill="(?!none)[^"]*"/g, '') }
        : { vb: '0 0 56 56', html: '' };
    }
    const i = inner[n];
    return (
      <svg
        viewBox={i.vb}
        class={c}
        fill="currentColor"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: i.html }}
        {...rest}
      />
    );
  };
};

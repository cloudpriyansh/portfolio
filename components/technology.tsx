export function TechnologyMark({ slug }: { slug: string }) {
  return <span className="technology-mark" style={{ maskImage: `url(/tech/${slug}.svg)`, WebkitMaskImage: `url(/tech/${slug}.svg)` }}/>;
}

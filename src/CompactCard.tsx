type CompactCardProps = {
  image?: string;
  imageAlt?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  author?: string;
  readTime?: string;
  href?: string;
  className?: string;
};

export default function CompactCard({
  image = 'https://assets.uniquel.io/components/stock/photo-1497366754035-f200968a6e72.jpg',
  imageAlt = 'Sunlit creative studio',
  eyebrow = 'Workspace',
  title = 'Designing for the quiet moments',
  description = 'Small details that make a working space feel calm, focused, and ready for the next idea.',
  author = 'Maya Chen',
  readTime = '6 min read',
  href,
  className = '',
}: CompactCardProps) {
  const content = (
    <article
      className={[
        'group h-auto w-full max-w-sm overflow-hidden rounded-[var(--radius-2xl,1rem)] border border-[color:var(--color-border,#e5e7eb)] bg-[var(--color-card,#fff)] shadow-sm transition-shadow hover:shadow-lg',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <img
        src={image}
        alt={imageAlt}
        className='aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105'
      />
      <div className='p-5'>
        <p className='text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-primary,#4f46e5)]'>
          {eyebrow}
        </p>
        <h3 className='mt-2 text-lg font-semibold tracking-tight text-[color:var(--color-card-foreground,#111827)]'>{title}</h3>
        <p className='mt-2 text-sm leading-6 text-[color:var(--color-muted-foreground,#4b5563)]'>{description}</p>
        <div className='mt-5 flex items-center justify-between border-t border-[color:var(--color-border,#f3f4f6)] pt-4 text-xs text-[color:var(--color-muted-foreground,#6b7280)]'>
          <span className='font-medium text-[color:var(--color-card-foreground,#374151)]'>{author}</span>
          <span>{readTime}</span>
        </div>
      </div>
    </article>
  );

  return href ? (
    <a href={href} className='block focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-ring,#4f46e5)] focus-visible:ring-offset-2'>
      {content}
    </a>
  ) : (
    content
  );
}

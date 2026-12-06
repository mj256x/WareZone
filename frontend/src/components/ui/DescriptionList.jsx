export function DescriptionList({ items }) {
    return (<dl className="dl">
      {items.map((item) => (<div key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value ?? '-'}</dd>
        </div>))}
    </dl>);
}

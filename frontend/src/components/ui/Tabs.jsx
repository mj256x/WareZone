export function Tabs({ tabs, active, onChange }) {
    return (<div className="tabs" role="tablist">
      {tabs.map((tab) => (<button key={tab.id} type="button" role="tab" className="tabs__tab" aria-selected={tab.id === active} onClick={() => onChange(tab.id)}>
          {tab.label}
        </button>))}
    </div>);
}

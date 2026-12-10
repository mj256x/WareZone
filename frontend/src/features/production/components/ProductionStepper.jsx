const STEPS = [
    { status: 'DRAFT', label: 'Draft' },
    { status: 'PLANNED', label: 'Planned' },
    { status: 'RELEASED', label: 'Released (reserved)' },
    { status: 'IN_PROGRESS', label: 'In production' },
    { status: 'PENDING_QC', label: 'Quality control' },
    { status: 'COMPLETED', label: 'Completed' },
];
export function ProductionStepper({ status }) {
    const current = STEPS.findIndex((step) => step.status === status);
    return (<ol className="stepper" aria-label="Production progress" style={{ listStyle: 'none', margin: 0 }}>
      {STEPS.map((step, index) => {
            const state = status === 'COMPLETED' || index < current ? 'done' : index === current ? 'current' : 'todo';
            return (<li key={step.status} className={`stepper__step stepper__step--${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="stepper__dot">{state === 'done' ? '✓' : index + 1}</span>
            <span>{step.label}</span>
          </li>);
        })}
    </ol>);
}

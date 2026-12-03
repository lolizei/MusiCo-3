import { Children, isValidElement, type ReactNode } from 'react';
import { DesktopSelect, type SelectItem } from './DesktopSelect';

/** Keep declarative options, with in-app popups on desktop and native browser selects. */
export function AppSelect({ label, value, onValueChange, children, disabled, testId, id, autoFocus }: {
  label:string; value:string | number; onValueChange(value:string):void;
  children:ReactNode; disabled?:boolean; testId?:string; id?:string; autoFocus?:boolean;
}) {
  const options = (nodes:ReactNode, group?:string):SelectItem[] => Children.toArray(nodes).flatMap(node => {
    if (!isValidElement<{value?:string|number;children?:ReactNode;disabled?:boolean;label?:string}>(node)) return [];
    if (node.type === 'optgroup') return options(node.props.children, node.props.label);
    if (node.type !== 'option') return [];
    const text = Children.toArray(node.props.children).join('');
    return [{value:String(node.props.value ?? text),label:text,disabled:node.props.disabled,group}];
  });
  return <DesktopSelect label={label} value={String(value)} items={options(children)} onChange={onValueChange} disabled={disabled} testId={testId} id={id} autoFocus={autoFocus}/>;
}

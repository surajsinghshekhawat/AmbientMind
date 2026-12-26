/**
 * Windows UI Automation control type ids → the AX role names Guide already
 * matches. Mapping follows Freefall's MIT `clients/windows/src/uia.rs`.
 */
const ROLES: Record<number, string> = {
  50000: 'AXButton',
  50002: 'AXCheckBox',
  50003: 'AXComboBox',
  50004: 'AXTextField',
  50005: 'AXLink',
  50006: 'AXImage',
  50007: 'AXCell',
  50011: 'AXMenuItem',
  50013: 'AXRadioButton',
  50015: 'AXSlider',
  50016: 'AXIncrementor',
  50019: 'AXTab',
  50020: 'AXStaticText',
  50024: 'AXRow',
  50029: 'AXCell',
  50030: 'AXTextArea',
  50031: 'AXButton',
  50032: 'AXGroup'
}

export function uiaRole(controlType: number): string {
  return ROLES[controlType] ?? 'AXUnknown'
}

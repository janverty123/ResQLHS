// What the alert screen shows for each hazard. The words and icon ids for the
// ACTION come from shared/actions.json (school-owned wording, not invented here).
import actions from '../../shared/actions.json';
import school from '../../shared/school.json';

// Colors are never the only signal: each hazard also has an icon and big text.
export const HAZARDS = {
  earthquake: { name: 'EARTHQUAKE', color: '#B00020', icon: 'home-alert' },
  typhoon: { name: 'TYPHOON', color: '#C2410C', icon: 'weather-hurricane' },
};

// Map the icon ids in actions.json to glyphs from MaterialCommunityIcons.
const ACTION_GLYPHS = {
  'drop-cover-hold': 'table-furniture',
  'stay-indoors': 'shield-home',
};

// Returns { glyph, label, detail, approved } for a hazard, or a safe fallback.
export function getAction(hazard) {
  const a = actions.actions[hazard];
  if (!a) {
    return { glyph: 'alert-octagon', label: 'Follow staff instructions', detail: '', approved: false };
  }
  return {
    glyph: ACTION_GLYPHS[a.icon] || 'alert-octagon',
    label: a.label.text,
    detail: a.detail.text,
    approved: a.label.approved === true && a.detail.approved === true,
  };
}

export const EVAC = school.evacuationArea; // { text, approved, ... }

// Plain names for lists and buttons.
export const HAZARD_LABEL = { earthquake: 'Earthquake', typhoon: 'Typhoon' };

// Every safety card from shared/actions.json (for the Guide tab).
// Wording is only what the file says; nothing is invented here.
export function listActions() {
  return Object.keys(actions.actions).map((hazard) => {
    const a = actions.actions[hazard];
    const base = getAction(hazard);
    return {
      hazard,
      glyph: base.glyph,
      label: base.label,
      detail: base.detail,
      afterShaking: a.afterShaking ? a.afterShaking.text : null,
      approved: base.approved,
    };
  });
}

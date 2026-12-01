const letterMetals = {
  Z: 'COPPER',
  H: 'IRON',
  G: 'GOLD',
  F: 'EMERALD',
  E: 'DIAMOND',
};

const letterTiers = {
  D: 'MASTER',
  C: 'HIGH_MASTER',
  B: 'HIGH_MASTER',
  A: 'ULTIMATE_MASTER',
  S: 'ULTIMATE_MASTER',
  T: 'LEGEND',
};

const subRanks = ['III', 'II', 'I'];

function titleCase(text) {
  return text.replace('_', ' ');
}

export function divisionCell(label = '') {
  if (!label) return { text: '' };
  const letter = label[0];
  const isLetterGrade = label.length <= 3 && label === letter.repeat(label.length) && (letterMetals[letter] || letterTiers[letter]);
  if (!isLetterGrade) return { text: titleCase(label) };
  if (letterMetals[letter]) {
    return { text: `${letterMetals[letter]} ${subRanks[label.length - 1]}`, title: label };
  }
  const tier = label === 'BBB' ? 'ULTIMATE_MASTER' : letterTiers[letter];
  return { text: titleCase(tier), title: label };
}

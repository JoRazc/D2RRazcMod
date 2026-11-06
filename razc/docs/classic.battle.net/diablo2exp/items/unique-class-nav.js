(() => {
  const include = document.currentScript;
  const links = [
    ["Amazon", "uamazon.html"],
    ["Assassin", "uassassin.html"],
    ["Necromancer", "unecromancer.html"],
    ["Barbarian", "ubarbarian.html"],
    ["Sorceress", "usorceress.html"],
    ["Druid", "udruid.html"],
    ["Paladin", "upaladin.html"],
    ["Warlock", "uwarlock.html"],
  ];

  const navigation = document.createDocumentFragment();
  const label = document.createElement("b");
  label.textContent = "Class-Specific Items";
  navigation.append(label, ": ");
  links.forEach(([name, file], index) => {
    if (index > 0) navigation.append(" | ");
    const link = document.createElement("a");
    link.href = new URL("normal/" + file, include.src).href;
    link.textContent = name;
    navigation.append(link);
  });
  include.before(navigation);
})();

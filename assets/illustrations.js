const Illustration = (() => {
  const marks = {
    coffee: '<path fill="#dba68b" d="M10 19h26v8q0 12-13 12T10 27z"/><path d="M36 21h4q10 3 0 10h-5M7 41h33M19 15q-5-4 0-8m9 8q-5-4 0-8"/>',
    sweet: '<path fill="#eac477" d="M7 26l21-14 14 12v15H7z"/><path fill="#edb8ad" d="M7 26h35v7H7z"/><circle cx="29" cy="12" r="4" fill="#cc8270"/>',
    food: '<path fill="#edb8a1" d="M7 24h36q-2 16-18 16T7 24z"/><path d="M13 21 36 8m-17 13L41 12M18 43h15"/>',
    nature: '<path fill="#a8b991" d="M24 7q-9-3-11 9-9 1-7 10 1 8 15 8h8q14 1 14-9 0-6-8-8-1-12-11-10z"/><path d="M24 43V22m0 10 6-5m-6 1-6-5M14 43h21"/>',
    art: '<path fill="#dec9a5" d="M25 8C5 9 3 28 12 37c10 10 24 1 19-4-7-7 5-6 8-10 5-6-3-15-14-15z"/><circle cx="17" cy="19" r="3" fill="#c98375"/><circle cx="26" cy="15" r="3" fill="#9aaa89"/><circle cx="34" cy="19" r="3" fill="#8aaaba"/><path d="m33 39 9-19 3 2-8 20z" fill="#e4ae7a"/>',
    book: '<path fill="#9bb4bc" d="M25 15q-8-8-19-3v25q11-5 19 3 8-8 19-3V12q-11-5-19 3z"/><path d="M25 15v24M11 18q5-2 9 1m-9 6q5-2 9 1m10-7q5-3 9-1m-9 8q5-3 9-1"/>',
    flag: '<path d="M13 43V8"/><path fill="#e1aa8a" d="M13 9q9-5 15 0t13 0v17q-8 5-14 0t-14 0z"/>',
    spark: '<path fill="#e9c689" d="M25 5q2 17 19 20-17 2-19 20-3-18-20-20 17-3 20-20z"/>',
    walk: '<circle cx="28" cy="9" r="5" fill="#e1aa8a"/><path d="m26 16-8 10-7 3m15-13 9 8 7 1M23 21l-4 12-7 10m11-16 8 7 4 9" stroke-width="3"/>',
    bike: '<circle cx="11" cy="35" r="8"/><circle cx="39" cy="35" r="8"/><path fill="#a8b991" d="m11 35 9-15 9 15zm9-15h13l-4 15M39 35l-7-22h6m-16 4h-8"/>',
    scooter: '<circle cx="11" cy="37" r="6" fill="#9bb4bc"/><circle cx="39" cy="37" r="6" fill="#9bb4bc"/><path fill="#e8c58a" d="M6 32q6-14 17-8l4 8h6l4-14 4 2-2 14H6z"/><path d="m37 18-4-6h-5"/>',
    car: '<path fill="#dca98b" d="M5 31l5-9 7-10h17l7 10 4 9v7H5z"/><path fill="#a9c4cb" d="M13 23l6-8h13l6 8z"/><circle cx="13" cy="38" r="5" fill="#70695e"/><circle cx="37" cy="38" r="5" fill="#70695e"/>'
  };
  const local={coffee:'coffee',sweet:'cupcake',book:'book-open',art:'brush',food:'pie-slice',nature:'potted-plant',camera:'camera',flag:'flag',building:'home',tree:'tree-pine'};
  function icon(kind) {
    if(local[kind]&&!marks[kind]) return '<svg viewBox="0 0 50 50" aria-hidden="true" class="ink-marker"><image href="assets/map/markers/'+local[kind]+'.svg" x="4" y="4" width="42" height="42"/></svg>';
    return '<svg viewBox="0 0 50 50" aria-hidden="true" fill="none" stroke="#4c5848" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+(marks[kind] || marks.flag)+'</svg>';
  }
  function kind(p) {
    if (p.icon === '🍰') return 'sweet';
    if (p.icon === '📚') return 'book';
    return p.kind;
  }
  return {icon, kind};
})();
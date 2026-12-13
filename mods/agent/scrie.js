'use strict';
// Scriere atomică: fișier temporar + rename, ca o oprire în mijloc să nu lase un fișier tăiat.
const fs = require('fs');
function scrieSigur(f, data, opt) {
  const t = f + '.tmp-' + process.pid;
  try {
    fs.writeFileSync(t, data, opt);
    fs.renameSync(t, f);
  } catch (e) { try { fs.unlinkSync(t); } catch {} throw e; }
}
module.exports = scrieSigur;

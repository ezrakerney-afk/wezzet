/* .gitignore generator: pick stacks, editors and systems; rules are merged without duplicates. Templates written for Wezzet. */
(() => {
  const { $, el } = DV;
  const T = {
    "Node.js": "node_modules/\nnpm-debug.log*\nyarn-debug.log*\nyarn-error.log*\npnpm-debug.log*\n.pnpm-store/\n.npm/\n.yarn/*\n!.yarn/releases\n!.yarn/plugins\ncoverage/\n.nyc_output/\n*.tsbuildinfo\n.eslintcache\n.cache/",
    "Next.js": ".next/\nout/\nnext-env.d.ts\n.vercel/",
    "Vite / front end": "dist/\ndist-ssr/\n*.local\n.vite/\n.parcel-cache/\n.turbo/\n.svelte-kit/\n.nuxt/\n.output/\n.astro/",
    "Python": "__pycache__/\n*.py[cod]\n*$py.class\n*.so\n.Python\nbuild/\ndist/\n*.egg-info/\n.eggs/\n.pytest_cache/\n.mypy_cache/\n.ruff_cache/\n.coverage\nhtmlcov/\n.tox/\n.venv/\nvenv/\nenv/\n.python-version\n.ipynb_checkpoints/",
    "Django": "*.log\nlocal_settings.py\ndb.sqlite3\ndb.sqlite3-journal\nmedia/\nstaticfiles/",
    "Jupyter": ".ipynb_checkpoints/\n*/.ipynb_checkpoints/*\nprofile_default/",
    "Go": "*.exe\n*.exe~\n*.dll\n*.so\n*.dylib\n*.test\n*.out\ngo.work\ngo.work.sum\nvendor/\nbin/",
    "Rust": "target/\n**/*.rs.bk\n*.pdb",
    "Java": "*.class\n*.jar\n*.war\n*.ear\n*.log\nhs_err_pid*\ntarget/\nbuild/\n.gradle/\n!gradle/wrapper/gradle-wrapper.jar\nout/",
    "Kotlin / Android": "*.apk\n*.aab\n*.ap_\n.gradle/\nbuild/\nlocal.properties\ncaptures/\n.externalNativeBuild/\n.cxx/\n*.keystore\n!debug.keystore\ngoogle-services.json",
    "Swift / Xcode": "xcuserdata/\n*.xcscmblueprint\n*.xccheckout\nDerivedData/\nbuild/\n*.moved-aside\n*.hmap\n*.ipa\n*.dSYM.zip\n*.dSYM\n.build/\nPods/\nCarthage/Build/\n.swiftpm/",
    "Flutter / Dart": ".dart_tool/\n.packages\n.pub-cache/\n.pub/\nbuild/\n.flutter-plugins\n.flutter-plugins-dependencies\n*.g.dart.bak",
    "C / C++": "*.o\n*.obj\n*.a\n*.lib\n*.so\n*.dylib\n*.dll\n*.exe\n*.out\n*.app\nbuild/\ncmake-build-*/\nCMakeFiles/\nCMakeCache.txt\ncompile_commands.json",
    ".NET / C#": "bin/\nobj/\n*.user\n*.suo\n*.userprefs\n.vs/\n*.nupkg\npackages/\nTestResults/\n*.rsuser",
    "Ruby / Rails": "*.gem\n.bundle/\nvendor/bundle/\nlog/*\n!log/.keep\ntmp/*\n!tmp/.keep\nstorage/*\n!storage/.keep\npublic/assets/\npublic/packs/\n.byebug_history\ncoverage/",
    "PHP / Laravel": "vendor/\ncomposer.phar\n.phpunit.result.cache\n/storage/*.key\n/public/hot\n/public/storage\nHomestead.json\nHomestead.yaml\n.php-cs-fixer.cache",
    "Unity": "[Ll]ibrary/\n[Tt]emp/\n[Oo]bj/\n[Bb]uild/\n[Bb]uilds/\n[Ll]ogs/\n[Uu]ser[Ss]ettings/\n[Mm]emoryCaptures/\n*.csproj\n*.sln\n*.pidb\n*.booproj\n*.unityproj\n*.apk\n*.unitypackage\ncrashlytics-build.properties",
    "Godot": ".godot/\n.import/\nexport.cfg\nexport_presets.cfg\n*.translation\nmono_crash.*.json",
    "Terraform": ".terraform/\n*.tfstate\n*.tfstate.*\ncrash.log\ncrash.*.log\n*.tfvars\n*.tfvars.json\noverride.tf\noverride.tf.json\n*_override.tf\n.terraformrc\nterraform.rc",
    "Docker": ".docker/\ndocker-compose.override.yml",
    "Cloudflare / Wrangler": ".wrangler/\n.dev.vars\nworker-configuration.d.ts",
    "Serverless / AWS": ".serverless/\n.aws-sam/\ncdk.out/\nsamconfig.toml",
    "Secrets and env files": ".env\n.env.*\n!.env.example\n*.pem\n*.key\n*.p12\n*.pfx\nsecrets.json\ncredentials.json",
    "Logs and temp files": "*.log\nlogs/\n*.tmp\n*.temp\n*.bak\n*.swp\ntmp/\ntemp/",
    "LaTeX": "*.aux\n*.bbl\n*.blg\n*.fdb_latexmk\n*.fls\n*.log\n*.out\n*.synctex.gz\n*.toc\n*.lof\n*.lot",
    "macOS": ".DS_Store\n.AppleDouble\n.LSOverride\n._*\n.Spotlight-V100\n.Trashes\n.fseventsd\n.TemporaryItems",
    "Windows": "Thumbs.db\nThumbs.db:encryptable\nehthumbs.db\nDesktop.ini\n$RECYCLE.BIN/\n*.lnk",
    "Linux": "*~\n.fuse_hidden*\n.directory\n.Trash-*\n.nfs*",
    "VS Code": ".vscode/*\n!.vscode/settings.json\n!.vscode/tasks.json\n!.vscode/launch.json\n!.vscode/extensions.json\n*.code-workspace\n.history/",
    "JetBrains IDEs": ".idea/\n*.iml\n*.ipr\n*.iws\nout/",
    "Vim": "[._]*.s[a-v][a-z]\n[._]*.sw[a-p]\nSession.vim\n.netrwhist\ntags",
    "Emacs": "*~\n\\#*\\#\n.\\#*\nauto-save-list/\n*.elc",
    "Sublime Text": "*.sublime-workspace\n*.sublime-project",
    "Claude Code / AI tools": ".claude/settings.local.json\n.aider*\n.cursor/\n",
  };
  const GROUPS = { "Languages and frameworks": Object.keys(T).slice(0, 18), "Tools and services": Object.keys(T).slice(18, 25), "Systems": ["macOS", "Windows", "Linux"], "Editors": ["VS Code", "JetBrains IDEs", "Vim", "Emacs", "Sublime Text", "Claude Code / AI tools"] };
  const host = $("#picks"), out = $("#out");
  for (const [g, names] of Object.entries(GROUPS)) {
    host.append(el("p", { class: "soft", style: "font-size:.8rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;margin:12px 0 6px", text: g }));
    host.append(el("div", { class: "dv-row" }, names.map((n) => el("label", { class: "check", style: "border:1px solid var(--line);border-radius:99px;padding:4px 12px;background:var(--bg)" }, el("input", { type: "checkbox", value: n, checked: ["Node.js", "macOS", "Windows", "VS Code", "Secrets and env files", "Logs and temp files"].includes(n) }), " " + n))));
  }
  function run() {
    const picked = [...host.querySelectorAll("input:checked")].map((x) => x.value);
    const seen = new Set(); const parts = [];
    for (const n of picked) {
      const lines = T[n].split("\n").filter((l) => l && !seen.has(l));
      lines.forEach((l) => seen.add(l));
      if (lines.length) parts.push(`# ${n}\n${lines.join("\n")}`);
    }
    const extra = $("#extra").value.trim();
    if (extra) parts.push("# Project\n" + extra);
    out.value = parts.join("\n\n") + (parts.length ? "\n" : "");
    DV.status(`${picked.length} template${picked.length === 1 ? "" : "s"}, ${seen.size} rules`);
  }
  host.addEventListener("change", run); $("#extra").addEventListener("input", DV.debounce(run, 150));
  $("#q").addEventListener("input", () => { const s = $("#q").value.toLowerCase(); host.querySelectorAll("label").forEach((l) => (l.style.display = !s || l.textContent.toLowerCase().includes(s) ? "" : "none")); });
  $("#copy").onclick = () => DV.copy(out.value, $("#copy"));
  $("#dl").onclick = () => DV.download(out.value, ".gitignore");
  $("#none").onclick = () => { host.querySelectorAll("input").forEach((x) => (x.checked = false)); run(); };
  run();
})();

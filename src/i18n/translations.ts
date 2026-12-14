export type Language = "en" | "es";

export interface Translations {
  nav: {
    about: string;
    education: string;
    certifications: string;
    libraries: string;
    projects: string;
    technologies: string;
    contact: string;
  };
  hero: {
    greeting: string;
    subtitle: string;
    tagline: string;
    ctaWork: string;
    ctaContact: string;
    scroll: string;
  };
  stats: {
    years: string;
    certifications: string;
    libraries: string;
    projects: string;
  };
  sections: {
    aboutMe: string;
    education: string;
    certifications: string;
    libraries: string;
    projects: string;
    technologies: string;
    contact: string;
  };
  headings: {
    about: string;
    education: string;
    certifications: string;
    libraries: string;
    projects: string;
    technologies: string;
    contact: string;
  };
  subs: {
    education: string;
    certifications: string;
    libraries: string;
    projects: string;
    technologies: string;
    contact: string;
  };
  about: {
    heading: string;
    bio: string;
  };
  highlights: {
    cloud: string;
    cloudDesc: string;
    mobile: string;
    mobileDesc: string;
    backend: string;
    backendDesc: string;
    data: string;
    dataDesc: string;
  };
  certifications: {
    starred: string;
    all: string;
  };
  libraries: {
    all: string;
  };
  settings: {
    theme: string;
    language: string;
  };
  footer: {
    rights: string;
    builtWith: string;
  };
  tools: {
    label: string;
    title: string;
    sub: string;
    open: string;
    jsonName: string;
    jsonDesc: string;
    base64Name: string;
    base64Desc: string;
    logicName: string;
    logicDesc: string;
  };
  logicSim: {
    label: string;
    title: string;
    sub: string;
    delete: string;
    clear: string;
    confirmClear: string;
    palette: string;
    unstable: string;
    input: string;
    output: string;
    not: string;
    and: string;
    or: string;
    xor: string;
    nand: string;
    nor: string;
    number: string;
    display: string;
    up: string;
    down: string;
    numberValue: string;
    pinIn: string;
    pinOut: string;
    saveAsComponent: string;
    nameLabel: string;
    save: string;
    cancel: string;
    edit: string;
    saveCanvas: string;
    saveAsNew: string;
    saveAsNewCanvas: string;
    menuFile: string;
    menuComponents: string;
    canvasSaved: string;
    canvasesTitle: string;
    newCanvas: string;
    showInternals: string;
    showBasic: string;
    internalsNote: string;
    basicNote: string;
    toolsLabel: string;
    toolSelect: string;
    toolPan: string;
    toolPanHint: string;
    zoomLabel: string;
    zoomIn: string;
    zoomOut: string;
    zoomReset: string;
    metricsButton: string;
    metricsTitle: string;
    metricsClose: string;
    metricsFps: string;
    metricsFrame: string;
    metricsWorst: string;
    metricsLong: string;
    metricsSim: string;
    metricsHeap: string;
    metricsNoHeap: string;
    metricsSize: string;
    metricsCpu: string;
    newComponent: string;
    confirmNewCanvas: string;
    confirmOk: string;
    canvasNameLabel: string;
    confirmOpenCanvas: string;
    confirmDeleteCanvas: string;
    exportedCanvases: string;
    importedCanvases: string;
    deleteComponent: string;
    confirmDeleteComponent: string;
    usedByComponents: string;
    usedByCanvases: string;
    deleteEffect: string;
    usedByNothing: string;
    componentsTitle: string;
    nameRequired: string;
    cycle: string;
    autoAlign: string;
    boxName: string;
    canvasTab: string;
    closeTab: string;
    confirmDiscard: string;
    properties: string;
    nothingSelected: string;
    canvasSettings: string;
    componentSettings: string;
    partsCount: string;
    transistorsCount: string;
    wiresCount: string;
    wireSelected: string;
    partsSelected: string;
    nameField: string;
    valueOn: string;
    inputsLabel: string;
    outputsLabel: string;
    duplicateInput: string;
    duplicateOutput: string;
    exportComponents: string;
    transistors: string;
    openInside: string;
    builtinNote: string;
    power: string;
    iconField: string;
    basicField: string;
    lockedField: string;
    groupField: string;
    groupNone: string;
    groupDefault: string;
    groupMismatch: string;
    multiNamePlaceholder: string;
    multiNameHint: string;
    rotatedField: string;
    iconNone: string;
    clock: string;
    clockSpeed: string;
    clockStopped: string;
    clockFlip: string;
    bjt: string;
    number8: string;
    display8: string;
    bitsField: string;
    labelsField: string;
    labelsPlaceholder: string;
    labelsHint: string;
    bitsHint: string;
    invertedOut: string;
    plainOut: string;
    transistor: string;
    transistorInv: string;
    join: string;
    importComponents: string;
    exportedCount: string;
    importedCount: string;
    importedSkipped: string;
    importedDropped: string;
    importInvalid: string;
    importNewer: string;
    importEmpty: string;
  };
  base64: {
    label: string;
    title: string;
    sub: string;
    encode: string;
    decode: string;
    input: string;
    output: string;
    placeholderEncode: string;
    placeholderDecode: string;
    copy: string;
    copied: string;
    clear: string;
    invalid: string;
    swap: string;
  };
  jsonViewer: {
    label: string;
    title: string;
    sub: string;
    privacy: string;
    inputTitle: string;
    placeholder: string;
    upload: string;
    paste: string;
    sample: string;
    clear: string;
    preview: string;
    edit: string;
    waiting: string;
    valid: string;
    invalid: string;
    dropHere: string;
    readError: string;
    tooBig: string;
    clipboardError: string;
    line: string;
    column: string;
    tip: string;
    previewTitle: string;
    tree: string;
    formatted: string;
    minified: string;
    search: string;
    expandAll: string;
    collapseAll: string;
    copy: string;
    download: string;
    copied: string;
    pathCopied: string;
    valueCopied: string;
    copyPath: string;
    copyValue: string;
    keys: string;
    depth: string;
    size: string;
    values: string;
    objects: string;
    arrays: string;
    strings: string;
    numbers: string;
    booleans: string;
    nulls: string;
    item: string;
    items: string;
    key: string;
    keysCount: string;
    showMore: string;
    showLess: string;
    noMatches: string;
    emptyObject: string;
    emptyArray: string;
    selectNode: string;
    openLink: string;
  };
  notFound: {
    label: string;
    title: string;
    sub: string;
    home: string;
    projects: string;
    contact: string;
  };
}

export const translations: Record<Language, Translations> = {
  en: {
    nav: {
      about: "About",
      education: "Education",
      certifications: "Certifications",
      libraries: "Libraries",
      projects: "Projects",
      technologies: "Technologies",
      contact: "Contact",
    },
    hero: {
      greeting: "Hi, I'm",
      subtitle: "Senior Full Stack Developer",
      tagline:
        "I design and build cloud-native platforms, cross-platform mobile apps and microservice-based web systems that deliver real business value.",
      ctaWork: "View my work",
      ctaContact: "Get in touch",
      scroll: "Scroll",
    },
    stats: {
      years: "Years of experience",
      certifications: "Certifications",
      libraries: "Open source libraries",
      projects: "Projects",
    },
    sections: {
      aboutMe: "About me",
      education: "Education",
      certifications: "Certifications",
      libraries: "Open Source Libraries",
      projects: "Projects",
      technologies: "Technologies",
      contact: "Contact",
    },
    headings: {
      about: "Turning complex problems into elegant software",
      education: "Academic foundation",
      certifications: "Validated expertise",
      libraries: "Giving back to open source",
      projects: "Things I've shipped",
      technologies: "My toolbox",
      contact: "Let's build something together",
    },
    subs: {
      education: "Formal training in engineering and information systems.",
      certifications:
        "Industry certifications across cloud, data, automation and more.",
      libraries:
        "Packages I maintain and publish on npm, pub.dev, crates.io, PyPI and Docker Hub.",
      projects: "Apps published on the stores and open sourced on GitHub.",
      technologies:
        "The technologies I use to design, build, deploy and monitor software.",
      contact:
        "Have a project in mind or just want to say hi? Find me on any of these platforms.",
    },
    about: {
      heading: "About me",
      bio: "Senior Full Stack Developer with almost 15 years of experience implementing solutions for digital transformation in the cloud (Azure, AWS), developing cross-platform mobile applications (Flutter, React Native, Cordova) as well as deploying web applications based on microservices (Java, .Net, Python)\nI have a wide range of certifications in Cloudera, Kubernetes, Azure, Terraform, Java, Python, UiPath that guarantee my knowledge\nMy previous experience allows me to understand and anticipate challenges, as well as propose solutions that add value to the business and ensure return on investment.",
    },
    highlights: {
      cloud: "Cloud",
      cloudDesc: "Azure, AWS, Kubernetes and Terraform",
      mobile: "Mobile",
      mobileDesc: "Flutter, React Native and Cordova",
      backend: "Backend",
      backendDesc: "Microservices in Java, .Net and Python",
      data: "Data",
      dataDesc: "Spark, Hadoop and Power BI",
    },
    certifications: {
      starred: "Starred",
      all: "All",
    },
    libraries: {
      all: "All",
    },
    settings: {
      theme: "Theme",
      language: "Language",
    },
    footer: {
      rights: "All rights reserved",
      builtWith: "Built with Astro",
    },
    tools: {
      label: "Tools",
      title: "Tools",
      sub: "Small utilities that run entirely in your browser.",
      open: "Open",
      jsonName: "JSON Viewer",
      jsonDesc:
        "Paste or upload JSON and explore it as an interactive, searchable tree.",
      base64Name: "Base64",
      base64Desc: "Encode a text to Base64, or decode Base64 back to text.",
      logicName: "Logic simulator",
      logicDesc: "Wire AND, OR, XOR and NOT gates, see the result live.",
    },
    logicSim: {
      label: "Tool",
      title: "Logic simulator",
      sub: "Drag logic gates onto the canvas, wire them, see the result live.",
      delete: "Delete",
      clear: "Clear",
      confirmClear: "Remove everything from the canvas?",
      palette: "Parts",
      unstable: "This circuit never settles: it keeps changing.",
      input: "Switch",
      output: "Light",
      not: "NOT",
      and: "AND",
      or: "OR",
      xor: "XOR",
      nand: "NAND",
      nor: "NOR",
      number: "4 bits number",
      display: "4 bits display",
      up: "Up",
      down: "Down",
      numberValue: "Number",
      pinIn: "Input",
      pinOut: "Output",
      saveAsComponent: "Save as component…",
      nameLabel: "Component name",
      save: "Save",
      cancel: "Cancel",
      edit: "Edit",
      saveCanvas: "Save canvas…",
      saveAsNew: "Save as new component…",
      saveAsNewCanvas: "Save as new canvas…",
      menuFile: "File",
      menuComponents: "Components",
      canvasSaved: "Canvas saved in this browser",
      canvasesTitle: "Canvases",
      newCanvas: "New canvas",
      showInternals: "Show internals",
      showBasic: "Show basic",
      basicNote:
        "Every box is opened until the components marked as basic (an AND, an OR...), which stay closed. This is only a view: turn the check off to edit. The input switches still work.",
      internalsNote:
        "Every box is opened up to its transistors, to see how much is inside. This is only a view: turn the check off to edit. The input switches still work.",
      toolsLabel: "Canvas tools",
      toolSelect: "Select",
      zoomLabel: "Zoom",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
      zoomReset: "Reset zoom to 100%",
      metricsButton: "Metrics",
      metricsTitle: "Metrics",
      metricsClose: "Close metrics",
      metricsFps: "Frames per second",
      metricsFrame: "Average frame",
      metricsWorst: "Slowest frame (last second)",
      metricsLong: "Frames over 50 ms (last 10 s)",
      metricsSim: "Simulation step",
      metricsHeap: "Memory in use",
      metricsNoHeap: "Not shown by this browser",
      metricsSize: "Parts · wires",
      metricsCpu:
        "Browsers do not share CPU usage with a page. Frame times show how busy the page is.",
      toolPan: "Pan",
      toolPanHint:
        "Drag the canvas to move around. Holding Space or the middle button does the same.",
      newComponent: "New component",
      confirmOk: "OK",
      confirmNewCanvas:
        "Start a new canvas? What is on the canvas now is not saved and will be lost.",
      canvasNameLabel: "Canvas name",
      confirmOpenCanvas: "Replace what is on the canvas with this saved one?",
      confirmDeleteCanvas: "Delete this saved canvas?",
      exportedCanvases: "canvases exported",
      importedCanvases: "canvases imported",
      deleteComponent: "Delete",
      usedByComponents: "Components that use it:",
      usedByCanvases: "Canvases that use it:",
      deleteEffect:
        "It is removed from all of them: they lose every copy, and the wires that went to it.",
      usedByNothing: "Nothing else uses it.",
      confirmDeleteComponent:
        "Delete this component? Every copy of it is removed too.",
      componentsTitle: "Components",
      nameRequired: "Give the component a name.",
      cycle: "A component cannot contain itself.",
      autoAlign: "Auto-align",
      boxName: "Name of the selected box",
      canvasTab: "Canvas",
      closeTab: "Close",
      confirmDiscard: "Discard the unsaved changes to this component?",
      properties: "Properties",
      nothingSelected: "Select a part or a wire to change its options.",
      canvasSettings: "Canvas",
      componentSettings: "Component",
      partsCount: "Gates",
      transistorsCount: "Transistors",
      wiresCount: "Wires",
      wireSelected: "Wire",
      partsSelected: "parts selected",
      nameField: "Name",
      valueOn: "On",
      inputsLabel: "Inputs",
      outputsLabel: "Outputs",
      duplicateInput: "Two input boxes cannot have the same name.",
      duplicateOutput: "Two output boxes cannot have the same name.",
      exportComponents: "Export",
      transistors: "Transistors",
      openInside: "Open inside",
      builtinNote:
        "This is how the gate is built. Flip the switches to see the current go through. It cannot be changed here: use Save as new component to make a copy of your own.",
      power: "Power supply",
      iconField: "Icon",
      basicField: "Basic component",
      lockedField: "Locked (auto-align does not move it)",
      groupField: "Group",
      groupNone: "No group",
      groupDefault: "All the bits",
      groupMismatch: "Both groups need the same number of ports.",
      multiNamePlaceholder: "Base name",
      multiNameHint: "Each box gets the name and a number: NAME0, NAME1…",
      rotatedField: "Vertical (inputs on top) · R",
      iconNone: "None (box with its name)",
      clock: "Clock",
      clockSpeed: "Speed",
      clockStopped: "Stopped",
      clockFlip: "Flip once",
      bjt: "Transistor",
      number8: "Input bits",
      display8: "Output bits",
      bitsField: "Bits",
      labelsField: "Option names",
      labelsPlaceholder: "Read\nWrite",
      labelsHint:
        "One name per line, in order: the first line is the value 0. There are {n} values. Leave it empty to type numbers.",
      bitsHint: "From 1 to 16. Wires to bits that disappear are removed.",
      invertedOut: "inverted",
      plainOut: "not inverted",
      transistor: "Transistor",
      transistorInv: "Inverting transistor",
      join: "Join",
      importComponents: "Import",
      exportedCount: "components exported",
      importedCount: "components imported",
      importedSkipped: "already there",
      importedDropped: "left out because they contain themselves",
      importInvalid: "That file is not a components file from this tool.",
      importNewer:
        "That file was made by a newer version of this tool. Reload the page to get the latest and try again.",
      importEmpty: "That file has no components.",
    },
    base64: {
      label: "Tool",
      title: "Base64",
      sub: "Encode text to Base64, or decode Base64 back to text. Runs in your browser.",
      encode: "Encode",
      decode: "Decode",
      input: "Input",
      output: "Output",
      placeholderEncode: "Type or paste the text to encode…",
      placeholderDecode: "Paste the Base64 to decode…",
      copy: "Copy",
      copied: "Copied",
      clear: "Clear",
      invalid: "This is not valid Base64 text.",
      swap: "Swap input and output",
    },
    jsonViewer: {
      label: "Tool",
      title: "JSON Viewer",
      sub: "Paste or upload some JSON and preview it as an interactive, searchable tree.",
      privacy:
        "Everything runs in your browser. Your data never leaves this page.",
      inputTitle: "Your JSON",
      placeholder:
        'Paste your JSON here, or drop a file…\n\n{ "hello": "world" }',
      upload: "Upload file",
      paste: "Paste",
      sample: "Try a sample",
      clear: "Clear",
      preview: "Preview",
      edit: "Edit JSON",
      waiting: "Waiting for JSON",
      valid: "Valid JSON",
      invalid: "Invalid JSON",
      dropHere: "Drop your JSON file here",
      readError: "That file couldn't be read.",
      tooBig: "That file is too large (8 MB max).",
      clipboardError:
        "The browser blocked clipboard access. Paste with Ctrl/⌘ + V instead.",
      line: "Line",
      column: "column",
      tip: "Tip: press Ctrl/⌘ + Enter to preview.",
      previewTitle: "Preview",
      tree: "Tree",
      formatted: "Formatted",
      minified: "Minified",
      search: "Search keys and values…",
      expandAll: "Expand all",
      collapseAll: "Collapse all",
      copy: "Copy",
      download: "Download",
      copied: "Copied to clipboard",
      pathCopied: "Path copied",
      valueCopied: "Value copied",
      copyPath: "Copy path",
      copyValue: "Copy value",
      keys: "Keys",
      depth: "Depth",
      size: "Size",
      values: "Values",
      objects: "Objects",
      arrays: "Arrays",
      strings: "Strings",
      numbers: "Numbers",
      booleans: "Booleans",
      nulls: "Nulls",
      item: "item",
      items: "items",
      key: "key",
      keysCount: "keys",
      showMore: "Show {n} more",
      showLess: "Show less",
      noMatches: "No matches for",
      emptyObject: "empty object",
      emptyArray: "empty array",
      selectNode: "Hover or click any value to see its path",
      openLink: "Open link",
    },
    notFound: {
      label: "Error 404",
      title: "Lost in the void",
      sub: "The page you're looking for doesn't exist or has been moved.",
      home: "Back home",
      projects: "See projects",
      contact: "Contact me",
    },
  },
  es: {
    nav: {
      about: "Sobre mí",
      education: "Educación",
      certifications: "Certificaciones",
      libraries: "Librerías",
      projects: "Proyectos",
      technologies: "Tecnologías",
      contact: "Contacto",
    },
    hero: {
      greeting: "Hola, soy",
      subtitle: "Desarrollador Full Stack Senior",
      tagline:
        "Diseño y construyo plataformas en la nube, apps móviles multiplataforma y sistemas web basados en microservicios que aportan valor real al negocio.",
      ctaWork: "Ver mi trabajo",
      ctaContact: "Contáctame",
      scroll: "Desliza",
    },
    stats: {
      years: "Años de experiencia",
      certifications: "Certificaciones",
      libraries: "Librerías open source",
      projects: "Proyectos",
    },
    sections: {
      aboutMe: "Sobre mí",
      education: "Educación",
      certifications: "Certificaciones",
      libraries: "Librerías de Código Abierto",
      projects: "Proyectos",
      technologies: "Tecnologías",
      contact: "Contacto",
    },
    headings: {
      about: "Convierto problemas complejos en software elegante",
      education: "Formación académica",
      certifications: "Experiencia certificada",
      libraries: "Contribuyendo al código abierto",
      projects: "Lo que he publicado",
      technologies: "Mi caja de herramientas",
      contact: "Construyamos algo juntos",
    },
    subs: {
      education: "Formación en ingeniería y sistemas de información.",
      certifications:
        "Certificaciones de la industria en nube, datos, automatización y más.",
      libraries:
        "Paquetes que mantengo y publico en npm, pub.dev, crates.io, PyPI y Docker Hub.",
      projects: "Apps publicadas en las tiendas y de código abierto en GitHub.",
      technologies:
        "Las tecnologías que uso para diseñar, construir, desplegar y monitorear software.",
      contact:
        "¿Tienes un proyecto en mente o solo quieres saludar? Encuéntrame en cualquiera de estas plataformas.",
    },
    about: {
      heading: "Sobre mí",
      bio: "Desarrollador Full Stack Senior con casi 15 años de experiencia implementando soluciones de transformación digital en la nube (Azure, AWS), desarrollando aplicaciones móviles multiplataforma (Flutter, React Native, Cordova) y desplegando aplicaciones web basadas en microservicios (Java, .Net, Python)\nCuento con una amplia gama de certificaciones en Cloudera, Kubernetes, Azure, Terraform, Java, Python, UiPath que avalan mis conocimientos\nMi experiencia previa me permite entender y anticipar los desafíos, así como proponer soluciones que aporten valor al negocio y aseguren el retorno de la inversión.",
    },
    highlights: {
      cloud: "Nube",
      cloudDesc: "Azure, AWS, Kubernetes y Terraform",
      mobile: "Móvil",
      mobileDesc: "Flutter, React Native y Cordova",
      backend: "Backend",
      backendDesc: "Microservicios en Java, .Net y Python",
      data: "Datos",
      dataDesc: "Spark, Hadoop y Power BI",
    },
    certifications: {
      starred: "Destacadas",
      all: "Todas",
    },
    libraries: {
      all: "Todas",
    },
    settings: {
      theme: "Tema",
      language: "Idioma",
    },
    footer: {
      rights: "Todos los derechos reservados",
      builtWith: "Hecho con Astro",
    },
    tools: {
      label: "Herramientas",
      title: "Herramientas",
      sub: "Pequeñas utilidades que se ejecutan completamente en tu navegador.",
      open: "Abrir",
      jsonName: "Visor de JSON",
      jsonDesc:
        "Pega o sube JSON y explóralo como un árbol interactivo con búsqueda.",
      base64Name: "Base64",
      base64Desc: "Codifica un texto en Base64, o decodifica Base64 a texto.",
      logicName: "Simulador de lógica",
      logicDesc:
        "Conecta compuertas AND, OR, XOR y NOT, mira el resultado en vivo.",
    },
    logicSim: {
      label: "Herramienta",
      title: "Simulador de lógica",
      sub: "Arrastra compuertas lógicas al lienzo, conéctalas, mira el resultado en vivo.",
      delete: "Borrar",
      clear: "Limpiar",
      confirmClear: "¿Quitar todo del lienzo?",
      palette: "Piezas",
      unstable: "Este circuito nunca se estabiliza: sigue cambiando.",
      input: "Interruptor",
      output: "Luz",
      not: "NOT",
      and: "AND",
      or: "OR",
      xor: "XOR",
      nand: "NAND",
      nor: "NOR",
      number: "Número de 4 bits",
      display: "Visor de 4 bits",
      up: "Subir",
      down: "Bajar",
      numberValue: "Número",
      pinIn: "Entrada",
      pinOut: "Salida",
      saveAsComponent: "Guardar como componente…",
      nameLabel: "Nombre del componente",
      save: "Guardar",
      cancel: "Cancelar",
      edit: "Editar",
      saveCanvas: "Guardar lienzo…",
      saveAsNew: "Guardar como componente nuevo…",
      saveAsNewCanvas: "Guardar como lienzo nuevo…",
      menuFile: "Archivo",
      menuComponents: "Componentes",
      canvasSaved: "Lienzo guardado en este navegador",
      canvasesTitle: "Lienzos",
      newCanvas: "Nuevo lienzo",
      showInternals: "Ver por dentro",
      showBasic: "Ver básicos",
      basicNote:
        "Cada caja se abre hasta llegar a los componentes marcados como básicos (un AND, un OR...), que se quedan cerrados. Es solo una vista: desmarca para editar. Los interruptores siguen funcionando.",
      internalsNote:
        "Cada caja se abre hasta sus transistores, para ver cuánto hay adentro. Es solo una vista: quita la marca para editar. Los interruptores de entrada siguen funcionando.",
      toolsLabel: "Herramientas del lienzo",
      toolSelect: "Seleccionar",
      zoomLabel: "Zoom",
      zoomIn: "Acercar",
      zoomOut: "Alejar",
      zoomReset: "Restablecer zoom al 100%",
      metricsButton: "Métricas",
      metricsTitle: "Métricas",
      metricsClose: "Cerrar métricas",
      metricsFps: "Cuadros por segundo",
      metricsFrame: "Cuadro medio",
      metricsWorst: "Cuadro más lento (último segundo)",
      metricsLong: "Cuadros de más de 50 ms (últimos 10 s)",
      metricsSim: "Paso de simulación",
      metricsHeap: "Memoria en uso",
      metricsNoHeap: "No lo muestra este navegador",
      metricsSize: "Piezas · cables",
      metricsCpu:
        "Los navegadores no dan el uso de CPU a la página. Los tiempos de cuadro muestran cuánto trabaja.",
      toolPan: "Mover",
      toolPanHint:
        "Arrastra el lienzo para recorrerlo. Mantener Espacio o el botón central hace lo mismo.",
      newComponent: "Nuevo componente",
      confirmOk: "Aceptar",
      confirmNewCanvas:
        "¿Empezar un lienzo nuevo? Lo que hay ahora en el lienzo no está guardado y se perderá.",
      canvasNameLabel: "Nombre del lienzo",
      confirmOpenCanvas:
        "¿Reemplazar lo que hay en el lienzo por este guardado?",
      confirmDeleteCanvas: "¿Borrar este lienzo guardado?",
      exportedCanvases: "lienzos exportados",
      importedCanvases: "lienzos importados",
      deleteComponent: "Borrar",
      usedByComponents: "Componentes que lo usan:",
      usedByCanvases: "Lienzos que lo usan:",
      deleteEffect:
        "Se quita de todos ellos: pierden cada copia y los cables que llegaban a él.",
      usedByNothing: "Nada más lo usa.",
      confirmDeleteComponent:
        "¿Borrar este componente? También se quitan todas sus copias.",
      componentsTitle: "Componentes",
      nameRequired: "Ponle un nombre al componente.",
      cycle: "Un componente no puede contenerse a sí mismo.",
      autoAlign: "Alinear automáticamente",
      boxName: "Nombre de la caja seleccionada",
      canvasTab: "Lienzo",
      closeTab: "Cerrar",
      confirmDiscard: "¿Descartar los cambios sin guardar de este componente?",
      properties: "Propiedades",
      nothingSelected:
        "Selecciona una pieza o un cable para cambiar sus opciones.",
      canvasSettings: "Lienzo",
      componentSettings: "Componente",
      partsCount: "Compuertas",
      transistorsCount: "Transistores",
      wiresCount: "Cables",
      wireSelected: "Cable",
      partsSelected: "piezas seleccionadas",
      nameField: "Nombre",
      valueOn: "Encendido",
      inputsLabel: "Entradas",
      outputsLabel: "Salidas",
      duplicateInput: "Dos cajas de entrada no pueden tener el mismo nombre.",
      duplicateOutput: "Dos cajas de salida no pueden tener el mismo nombre.",
      exportComponents: "Exportar",
      transistors: "Transistores",
      openInside: "Abrir por dentro",
      builtinNote:
        "Así está hecha la compuerta. Cambia los interruptores para ver pasar la corriente. Aquí no se puede modificar: usa Guardar como componente nuevo para hacerte una copia propia.",
      power: "Fuente de alimentación",
      iconField: "Icono",
      basicField: "Componente básico",
      lockedField: "Bloqueado (alinear no lo mueve)",
      groupField: "Grupo",
      groupNone: "Sin grupo",
      groupDefault: "Todos los bits",
      groupMismatch: "Los dos grupos necesitan la misma cantidad de puertos.",
      multiNamePlaceholder: "Nombre base",
      multiNameHint:
        "Cada caja recibe el nombre y un número: NOMBRE0, NOMBRE1…",
      rotatedField: "Vertical (entradas arriba) · R",
      iconNone: "Ninguno (caja con su nombre)",
      clock: "Reloj",
      clockSpeed: "Velocidad",
      clockStopped: "Detenido",
      clockFlip: "Cambiar una vez",
      bjt: "Transistor",
      number8: "Bits de entrada",
      display8: "Bits de salida",
      bitsField: "Bits",
      labelsField: "Nombres de las opciones",
      labelsPlaceholder: "Leer\nEscribir",
      labelsHint:
        "Un nombre por línea, en orden: la primera línea es el valor 0. Hay {n} valores. Déjalo vacío para escribir números.",
      bitsHint: "De 1 a 16. Los cables a bits que desaparecen se quitan.",
      invertedOut: "invertida",
      plainOut: "sin invertir",
      transistor: "Transistor",
      transistorInv: "Transistor inverso",
      join: "Unión",
      importComponents: "Importar",
      exportedCount: "componentes exportados",
      importedCount: "componentes importados",
      importedSkipped: "ya estaban",
      importedDropped: "omitidos porque se contienen a sí mismos",
      importInvalid: "Ese archivo no es de componentes de esta herramienta.",
      importNewer:
        "Ese archivo lo hizo una versión más nueva de esta herramienta. Recarga la página para tener la última e inténtalo de nuevo.",
      importEmpty: "Ese archivo no tiene componentes.",
    },
    base64: {
      label: "Herramienta",
      title: "Base64",
      sub: "Codifica texto en Base64, o decodifica Base64 a texto. Se ejecuta en tu navegador.",
      encode: "Codificar",
      decode: "Decodificar",
      input: "Entrada",
      output: "Salida",
      placeholderEncode: "Escribe o pega el texto a codificar…",
      placeholderDecode: "Pega el Base64 a decodificar…",
      copy: "Copiar",
      copied: "Copiado",
      clear: "Limpiar",
      invalid: "Este texto no es Base64 válido.",
      swap: "Intercambiar entrada y salida",
    },
    jsonViewer: {
      label: "Herramienta",
      title: "Visor de JSON",
      sub: "Pega o sube un JSON y míralo como un árbol interactivo en el que puedes buscar.",
      privacy:
        "Todo se ejecuta en tu navegador. Tus datos nunca salen de esta página.",
      inputTitle: "Tu JSON",
      placeholder:
        'Pega tu JSON aquí, o suelta un archivo…\n\n{ "hola": "mundo" }',
      upload: "Subir archivo",
      paste: "Pegar",
      sample: "Probar un ejemplo",
      clear: "Limpiar",
      preview: "Vista previa",
      edit: "Editar JSON",
      waiting: "Esperando JSON",
      valid: "JSON válido",
      invalid: "JSON inválido",
      dropHere: "Suelta aquí tu archivo JSON",
      readError: "No se pudo leer ese archivo.",
      tooBig: "Ese archivo es demasiado grande (máximo 8 MB).",
      clipboardError:
        "El navegador bloqueó el acceso al portapapeles. Pega con Ctrl/⌘ + V.",
      line: "Línea",
      column: "columna",
      tip: "Consejo: presiona Ctrl/⌘ + Enter para ver la vista previa.",
      previewTitle: "Vista previa",
      tree: "Árbol",
      formatted: "Formateado",
      minified: "Minificado",
      search: "Buscar claves y valores…",
      expandAll: "Expandir todo",
      collapseAll: "Contraer todo",
      copy: "Copiar",
      download: "Descargar",
      copied: "Copiado al portapapeles",
      pathCopied: "Ruta copiada",
      valueCopied: "Valor copiado",
      copyPath: "Copiar ruta",
      copyValue: "Copiar valor",
      keys: "Claves",
      depth: "Profundidad",
      size: "Tamaño",
      values: "Valores",
      objects: "Objetos",
      arrays: "Arreglos",
      strings: "Textos",
      numbers: "Números",
      booleans: "Booleanos",
      nulls: "Nulos",
      item: "elemento",
      items: "elementos",
      key: "clave",
      keysCount: "claves",
      showMore: "Mostrar {n} más",
      showLess: "Mostrar menos",
      noMatches: "Sin resultados para",
      emptyObject: "objeto vacío",
      emptyArray: "arreglo vacío",
      selectNode: "Pasa el cursor o haz clic en un valor para ver su ruta",
      openLink: "Abrir enlace",
    },
    notFound: {
      label: "Error 404",
      title: "Perdido en el vacío",
      sub: "La página que buscas no existe o fue movida.",
      home: "Volver al inicio",
      projects: "Ver proyectos",
      contact: "Contáctame",
    },
  },
};

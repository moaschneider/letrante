// Variáveis que recebem os diversos processamentos e que vão ser inseridas nas divs
let htmlOutput = '';
let htmlResultado = '';
let htmlListaDeImagens = '';
let references = [];

// Nomes das divs onde entra o html código e o html resultante
const htmlCodigoDiv = document.getElementById('htmlCodigo');
const htmlResultadoDiv = document.getElementById('htmlResultado');
const htmlListaDeImagensDiv = document.getElementById('htmlListaDeImagens');

// ::: PROCESSA BOLD E ITÁLICO :::
function converteInlineTags(text) {

    text = text.replace(/\(st\)(.*?)\(st\)/g, '<strong>$1</strong>'); // Negrito com (st)
    text = text.replace(/\(em\)(.*?)\(em\)/g, '<em>$1</em>'); // Negrito com (em)
    text = text.replace(/\(sup\)(.*?)\(sup\)/g, '<sup>$1</sup>'); // Superescrito com (sup)
    text = text.replace(/\(sub\)(.*?)\(sub\)/g, '<sub>$1</sub>'); // Subscrito com (sub)
    text = text.replace(/\(code\)(.*?)\(code\)/g, '<code>$1</code>'); // Code com (code)
    text = text.replace(/\(br\)/g, '<br>'); // Insere quebra de linha <br>

    text = addReferenceAtReferenceList(text);

    text = destacarPalavras(text);

    return text;
}

function addReferenceAtReferenceList(text) {
    if (text.includes('(ref [')) {
        const refMatches = text.match(/\(ref \[(.*?)\]\)/g);
        if (refMatches) {
            refMatches.forEach(match => {
                const refText = match.replace('(ref [', '').replace('])', '');
                if (!references.includes(refText)) {
                    references.push(refText);
                }
                text = text.replace(match, refText);
            });
        }
    }
    return text;
}

function converteHtmlToEntityNames(text) {
    return text
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

const palavrasProibidas = [];
const unidadesMedida = ['ºC', 'kg', 'm2', 'mm', 'km', 'L', 'ml', 'm', 'g', 'cm', 'Ω', 'KΩ', 'MΩ', 'V', 'W', 'Hz'];

function destacarPalavras(texto) {
    // palavrasProibidas.forEach(palavra => {
    //     // Tratar o ponto de interrogação separadamente
    //     if (palavra === '\\?') {
    //         texto = texto.replace(/([\p{L}\w]+)\?/gu, '<span style="color: red;">$1?</span>');
    //     } else {
    //         // Regex com bordas de palavras para outras palavras proibidas
    //         const regex = new RegExp(`\\b(${palavra})\\b`, 'gi');
    //         texto = texto.replace(regex, '<span style="color: red;">$1</span>');
    //     }
    // });
    
    // // Remove as barras invertidas que escapam os pontos de interrogação
    // texto = texto.replace(/\\\?/g, '?');
    
    // Destacar números sem espaço antes das unidades de medida
    unidadesMedida.forEach(unidade => {
        const regex = new RegExp(`(\\d+)(${unidade})`, 'g'); // detecta números seguidos diretamente pela unidade
        texto = texto.replace(regex, '<span style="color: red; font-weight: bold;">$1$2</span>');
    });

    // Destaca palavras possivelmente quebradas com hífen
    texto = texto.replace(/(\w+[-][\s]+\w+)/gi, '<span style="color: red; font-weight: bold;">$1</span>');

    // Elimina hífen e une as duas partes de palavra quebrada por hifenização.
    texto = texto.replace(/(\w+)[-][\s+](\w+)/gi, '$1$2');

    return texto;    
}

function limpaTexto(texto){
    return texto
    .replace(/[\r\n]+/g, ' ')        // Remove quebra de linha
    .replace(/\s{2,}/g, ' ')     // Remove espaços excessivos
    .trim();                    // Remove espaços no início e no final
}

const LIST_MARKER_PATTERN = /\((ul|ol)[ \t]*(\d+)?(?:;[ \t]*([^)]*))?\)/;
const STRUCTURAL_TAG_PATTERN = /\((?:precode|codeblock|pre|table|box|\/box|block|\/block|ul[ \t]*\d*(?:;[^)]*)?|ol[ \t]*\d*(?:;[^)]*)?|linha)\)|\(img(?=\s*\||[;)])|(?:^|[ \t\r\n])#{1,6}(?=[ \t]+[^# \t\r\n])/;

function parseListMarker(marker) {
    const match = marker.match(LIST_MARKER_PATTERN);
    if (!match) return null;

    return {
        type: match[1],
        level: Math.max(1, Number(match[2] || 1)),
        options: (match[3] || '').trim()
    };
}

function findTagEnd(text, startIndex) {
    let depth = 0;

    for (let index = startIndex; index < text.length; index++) {
        if (text[index] === '(') {
            depth++;
        } else if (text[index] === ')') {
            depth--;
            if (depth === 0) return index;
        }
    }

    return -1;
}

function splitParagraphAtImageMarkers(text) {
    const imageStartPattern = /\(img(?=\s*\||[;)])/g;
    const paragraphs = [];
    let contentStart = 0;
    let match;

    while ((match = imageStartPattern.exec(text)) !== null) {
        const tagEnd = findTagEnd(text, match.index);
        if (tagEnd < 0) {
            imageStartPattern.lastIndex = match.index + match[0].length;
            continue;
        }

        paragraphs.push(text.slice(contentStart, match.index));
        paragraphs.push(text.slice(match.index, tagEnd + 1));
        contentStart = tagEnd + 1;
        imageStartPattern.lastIndex = contentStart;
    }

    paragraphs.push(text.slice(contentStart));
    return paragraphs;
}

function findListBoundary(text, startIndex) {
    const structuralTagPattern = new RegExp(STRUCTURAL_TAG_PATTERN.source, 'g');
    structuralTagPattern.lastIndex = startIndex;
    let match;

    while ((match = structuralTagPattern.exec(text)) !== null) {
        if (!parseListMarker(match[0])) return match.index;
    }

    return text.length;
}

function findContainingTableEnd(text, startIndex) {
    const tableMarkerPattern = /\(table\)/g;
    let isInsideTable = false;
    let match;

    while ((match = tableMarkerPattern.exec(text)) !== null && match.index < startIndex) {
        isInsideTable = !isInsideTable;
    }

    if (!isInsideTable) return -1;
    return match ? match.index + '(table)'.length : text.length;
}

function splitParagraphAtListTags(text) {
    if (/^\(img(?=\s*\||[;)])/.test(text)) return [text];

    const listMarkerPattern = new RegExp(LIST_MARKER_PATTERN.source, 'g');
    const paragraphs = [];
    let contentStart = 0;
    let match;

    while ((match = listMarkerPattern.exec(text)) !== null) {
        const tableEnd = findContainingTableEnd(text, match.index);
        if (tableEnd >= 0) {
            listMarkerPattern.lastIndex = tableEnd;
            continue;
        }

        const listMarker = match[0];
        const listEnd = findListBoundary(text, match.index + listMarker.length);

        paragraphs.push(text.slice(contentStart, match.index));
        paragraphs.push(text.slice(match.index, listEnd));
        contentStart = listEnd;
        listMarkerPattern.lastIndex = listEnd;
    }

    paragraphs.push(text.slice(contentStart));
    return paragraphs;
}

function parseImageMarker(marker) {
    const imageTag = marker.trim();
    const tagEnd = findTagEnd(imageTag, 0);
    if (!imageTag.startsWith('(img') || tagEnd !== imageTag.length - 1) return null;

    const fields = Object.create(null);
    const pipeSyntax = imageTag.match(/^\(img\s*\|/);

    if (pipeSyntax) {
        const values = imageTag.slice(pipeSyntax[0].length, -1).split('|').map(value => value.trim());
        [fields.url, fields.caption, fields.source, fields.description, fields.backgroundColor, fields.textColor] = values;
        return fields;
    }

    const parameters = imageTag
        .slice('(img'.length, -1)
        .replace(/^\s*;\s*/, '')
        .trim();
    if (!parameters) return fields;

    const fieldNames = {
        url: 'url',
        src: 'url',
        legenda: 'caption',
        caption: 'caption',
        fonte: 'source',
        source: 'source',
        descricao: 'description',
        alt: 'alt',
        fundo: 'backgroundColor',
        background: 'backgroundColor',
        texto: 'textColor',
        text: 'textColor',
        titulo: 'title',
        title: 'title',
        largura: 'width',
        width: 'width',
        altura: 'height',
        height: 'height',
        classe: 'className',
        class: 'className',
        id: 'id',
        loading: 'loading',
        decoding: 'decoding',
        role: 'role'
    };

    parameters.split(';').forEach(parameter => {
        const fieldMatch = parameter.match(/^\s*\(([^)]+)\)\s*([\s\S]*)$/);
        if (!fieldMatch) return;

        const fieldName = fieldMatch[1]
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
        const field = Object.prototype.hasOwnProperty.call(fieldNames, fieldName)
            ? fieldNames[fieldName]
            : null;
        const value = fieldMatch[2].trim();

        if (field) {
            fields[field] = value;
        } else if (/^(?:aria-[a-z][a-z0-9-]*|data-[a-z][a-z0-9-]*)$/.test(fieldName)) {
            if (!fields.attributes) fields.attributes = Object.create(null);
            fields.attributes[fieldName] = value;
        }
    });

    return fields;
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function splitTitleAtStructuralTag(text) {
    const headingMatch = text.match(/^\s*(#{1,6})\s*/);
    if (!headingMatch) return [text];

    const titleContentStart = headingMatch[0].length;
    const titleContent = text.slice(titleContentStart);
    const boundary = STRUCTURAL_TAG_PATTERN.exec(titleContent);

    if (!boundary) return [text];

    const heading = `${headingMatch[1]} ${titleContent.slice(0, boundary.index)}`;
    const remainingContent = titleContent.slice(boundary.index);
    return [heading, remainingContent];
}

function splitParagraphAtTitleLines(text) {
    if (/^\s*\((?:precode|codeblock|pre)\)/.test(text)) return [text];

    const headingStart = /\r?\n[ \t]*(?=#{1,6})/g;
    const paragraphs = [];
    let contentStart = 0;
    let match;

    while ((match = headingStart.exec(text)) !== null) {
        paragraphs.push(text.slice(contentStart, match.index));
        contentStart = match.index + match[0].length;
    }

    paragraphs.push(text.slice(contentStart));
    return paragraphs;
}

function splitParagraphAtCodeblocks(text) {
    if (/^\s*\((?:precode|pre)\)/.test(text)) return [text];

    const codeblockStart = /(^|\r?\n)[ \t]*\(codeblock\)/g;
    const paragraphs = [];
    let contentStart = 0;
    let match;

    while ((match = codeblockStart.exec(text)) !== null) {
        const markerStart = match.index + match[0].length - '(codeblock)'.length;
        const codeContentStart = markerStart + '(codeblock)'.length;
        const codeContent = text.slice(codeContentStart);
        const boundary = STRUCTURAL_TAG_PATTERN.exec(codeContent);
        const codeblockEnd = boundary ? codeContentStart + boundary.index : text.length;

        paragraphs.push(text.slice(contentStart, match.index));
        paragraphs.push(text.slice(markerStart, codeblockEnd));
        contentStart = codeblockEnd;

        if (!boundary) {
            contentStart = text.length;
            break;
        }

        codeblockStart.lastIndex = codeblockEnd;
    }

    paragraphs.push(text.slice(contentStart));
    return paragraphs;
}

function addAutoClosingTagBoundaries(text, tagName) {
    const blockTagPattern = new RegExp(`\\(${tagName}\\)|\\(/${tagName}\\)`, 'g');
    const openBlocks = [];
    const pairedBlocks = new Map();
    let blockTag;

    while ((blockTag = blockTagPattern.exec(text)) !== null) {
        if (blockTag[0] === `(${tagName})`) {
            openBlocks.push(blockTag.index);
        } else if (openBlocks.length > 0) {
            pairedBlocks.set(openBlocks.pop(), blockTag.index);
        }
    }

    const blockStartPattern = new RegExp(`\\(${tagName}\\)`, 'g');
    let contentStart = 0;
    let output = '';

    while ((blockTag = blockStartPattern.exec(text)) !== null) {
        const closingIndex = pairedBlocks.get(blockTag.index);
        if (closingIndex !== undefined) {
            blockStartPattern.lastIndex = closingIndex + `(/${tagName})`.length;
            continue;
        }

        const contentStartIndex = blockTag.index + `(${tagName})`.length;
        const content = text.slice(contentStartIndex);
        const structuralBoundary = STRUCTURAL_TAG_PATTERN.exec(content);
        const paragraphBoundaryIndex = text.indexOf('(p)', contentStartIndex);
        const structuralBoundaryIndex = structuralBoundary
            ? contentStartIndex + structuralBoundary.index
            : text.length;
        const contentEnd = Math.min(structuralBoundaryIndex, paragraphBoundaryIndex < 0 ? text.length : paragraphBoundaryIndex);

        output += text.slice(contentStart, blockTag.index);
        output += `(p)(${tagName})(p)`;
        output += text.slice(contentStartIndex, contentEnd);
        output += `(p)(/${tagName})(p)`;
        contentStart = contentEnd;

        if (contentEnd === text.length) break;
        blockStartPattern.lastIndex = contentEnd;
    }

    return output + text.slice(contentStart);
}

function addAutoClosingBlockBoundaries(text) {
    return ['block', 'box'].reduce(
        (currentText, tagName) => addAutoClosingTagBoundaries(currentText, tagName),
        text
    );
}

function addAutoClosingTableBoundaries(text) {
    const tableMarkerPattern = /\(table\)/g;
    let contentStart = 0;
    let output = '';
    let tableMarker;

    while ((tableMarker = tableMarkerPattern.exec(text)) !== null) {
        const tableContentStart = tableMarker.index + '(table)'.length;
        const closingTableIndex = text.indexOf('(table)', tableContentStart);
        const paragraphBoundaryIndex = text.indexOf('(p)', tableContentStart);
        const hasLegacyClosingTag = closingTableIndex >= 0
            && (paragraphBoundaryIndex < 0 || closingTableIndex < paragraphBoundaryIndex);
        const structuralTagPattern = new RegExp(STRUCTURAL_TAG_PATTERN.source, 'g');
        structuralTagPattern.lastIndex = tableContentStart;
        const structuralBoundary = structuralTagPattern.exec(text);
        const structuralBoundaryIndex = structuralBoundary
            ? structuralBoundary.index
            : text.length;
        const boundaryIndex = Math.min(
            structuralBoundaryIndex,
            paragraphBoundaryIndex < 0 ? text.length : paragraphBoundaryIndex
        );

        output += text.slice(contentStart, tableMarker.index);

        if (hasLegacyClosingTag) {
            const closingTagEnd = closingTableIndex + '(table)'.length;
            output += `(p)${text.slice(tableMarker.index, closingTagEnd)}(p)`;
            contentStart = closingTagEnd;
            tableMarkerPattern.lastIndex = closingTagEnd;
            continue;
        }

        output += `(p)${text.slice(tableMarker.index, boundaryIndex)}(table)(p)`;
        contentStart = boundaryIndex;

        if (boundaryIndex === text.length) break;
        tableMarkerPattern.lastIndex = boundaryIndex;
    }

    return output + text.slice(contentStart);
}

function addPrecodeBoundaries(text) {
    const precodeStartPattern = /\(precode\)/g;
    let contentStart = 0;
    let output = '';
    let match;

    while ((match = precodeStartPattern.exec(text)) !== null) {
        const precodeContentStart = match.index + '(precode)'.length;
        const precodeContent = text.slice(precodeContentStart);
        const structuralBoundary = STRUCTURAL_TAG_PATTERN.exec(precodeContent);
        const paragraphBoundaryIndex = text.indexOf('(p)', precodeContentStart);
        const structuralBoundaryIndex = structuralBoundary
            ? precodeContentStart + structuralBoundary.index
            : text.length;
        const precodeEnd = Math.min(
            structuralBoundaryIndex,
            paragraphBoundaryIndex < 0 ? text.length : paragraphBoundaryIndex
        );

        output += text.slice(contentStart, match.index);
        output += '(p)(precode)';
        output += text.slice(precodeContentStart, precodeEnd);
        output += '(p)';
        contentStart = precodeEnd;

        if (precodeEnd === text.length) break;
        precodeStartPattern.lastIndex = precodeEnd;
    }

    return output + text.slice(contentStart);
}

function addParagraphAlignmentBoundaries(text) {
    return text.replace(
        /\(p;[ \t]*\(alinhar\)[ \t]*(centralizar|direita)[ \t]*\)/gi,
        marker => `(p)${marker}`
    );
}

// ::: 1 - RECEBE O TEXTO, REMOVE ESPAÇOS E QUEBRAS EXCESSIVAS E PROCESSA PARÁGRAFOS :::
const AUTO_GENERATE_DELAY = 1000;
let autoGenerateTimeout;

function generateText() {
    clearTimeout(autoGenerateTimeout);
    autoGenerateTimeout = null;
    
    // let textInput = document.getElementById('textInput').value;
    const textInputValue = addAutoClosingTableBoundaries(
        addPrecodeBoundaries(
            addAutoClosingBlockBoundaries(
                addParagraphAlignmentBoundaries(textInput.value)
            )
        )
    );
    
    // Reset references array at the start of each generation
    references = [];
    
    // Divide o texto em parágrafos usando (p)
    const paragraphs = textInputValue
        .split('(p)')
        .flatMap(splitParagraphAtCodeblocks)
        .flatMap(splitParagraphAtImageMarkers)
        .flatMap(splitParagraphAtListTags)
        .flatMap(splitParagraphAtTitleLines)
        .flatMap(splitTitleAtStructuralTag)
        .map(paragraph => /^(?:\(codeblock\)|\(precode\))/.test(paragraph) ? paragraph : paragraph.trim())
        .filter(paragraph => paragraph.length > 0);
    
    // Variáveis que recebem os diversos processamentos ao longo do script e que vão ser inseridas nas divs
    htmlOutput = '';
    htmlResultado = '';
    htmlListaDeImagens = '';
    
    processarParagrafos(paragraphs);

    // Mostra a div com os previews de texto e html
    document.querySelector('.textos').style.display = 'flex';

    // const htmlOutputAjustado = removeEspacamentoDuplicado(htmlOutput);
    
    // htmlCodigoDiv.textContent = htmlOutputAjustado;
    htmlCodigoDiv.textContent = htmlOutput;
    // htmlResultadoDiv.innerHTML = htmlOutputAjustado;
    htmlResultadoDiv.innerHTML = htmlOutput;
    htmlListaDeImagensDiv.innerHTML = htmlListaDeImagens;

    // Add references to the references div
    const referenciasContainer = document.getElementById('referenciasContainer');
    if (references.length > 0) {
        const referenciasDiv = document.getElementById('referencias');
        // Sort references alphabetically
        const sortedReferences = references.sort((a, b) => a.localeCompare(b, 'pt-BR'));
        referenciasDiv.innerHTML = '<ul>\n' + 
            sortedReferences.map(ref => `  <li>${ref}</li>`).join('\n') + 
            '\n</ul>';
        referenciasContainer.style.display = 'block';
    } else {
        referenciasContainer.style.display = 'none';
    }
}

textInput.addEventListener('input', () => {
    clearTimeout(autoGenerateTimeout);
    autoGenerateTimeout = setTimeout(() => {
        autoGenerateTimeout = null;
        generateText();
    }, AUTO_GENERATE_DELAY);
});

function romanNumeralToNumber(numeral) {
    const normalizedNumeral = numeral.toUpperCase();
    const validRomanNumeral = /^(?=.+)M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
    if (!validRomanNumeral.test(normalizedNumeral)) return null;

    const values = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    let total = 0;

    for (let index = 0; index < normalizedNumeral.length; index++) {
        const currentValue = values[normalizedNumeral[index]];
        const nextValue = values[normalizedNumeral[index + 1]] || 0;
        total += currentValue < nextValue ? -currentValue : currentValue;
    }

    return total;
}

function parseOrderedListOptions(options) {
    if (!options) return null;

    const [styleToken, startToken] = options.split(/\s+/);
    if (/^0\d+$/.test(styleToken) && !startToken) {
        const start = Number(styleToken);
        return Number.isSafeInteger(start)
            ? { listStyle: 'decimal-leading-zero', start }
            : null;
    }

    const normalizedStyle = styleToken
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const isUppercase = styleToken === styleToken.toUpperCase() && styleToken !== styleToken.toLowerCase();
    let listStyle;

    if (['i', 'roman', 'romano', 'romanos'].includes(normalizedStyle)) {
        listStyle = isUppercase ? 'upper-roman' : 'lower-roman';
    } else if (['a', 'alpha', 'alfabetico', 'alfabetica'].includes(normalizedStyle)) {
        listStyle = isUppercase ? 'upper-alpha' : 'lower-alpha';
    } else if (['decimal', '0', 'zero'].includes(normalizedStyle)) {
        listStyle = 'decimal-leading-zero';
    } else {
        return null;
    }

    let start = null;
    if (startToken) {
        if (listStyle.endsWith('roman')) {
            start = romanNumeralToNumber(startToken);
        } else if (listStyle.endsWith('alpha') && /^[a-z]$/i.test(startToken)) {
            start = startToken.toUpperCase().charCodeAt(0) - 64;
        } else if (listStyle === 'decimal-leading-zero' && /^\d+$/.test(startToken)) {
            const numericStart = Number(startToken);
            if (Number.isSafeInteger(numericStart)) start = numericStart;
        }
    }

    return { listStyle, start };
}

function parseNestedListItems(paragraph) {
    const listMarkerPattern = new RegExp(LIST_MARKER_PATTERN.source, 'g');
    const matches = [];
    let match;

    while ((match = listMarkerPattern.exec(paragraph)) !== null) {
        matches.push({ marker: match[0], index: match.index });
    }

    const rootItems = [];
    const parentStack = [];

    matches.forEach((listMatch, index) => {
        const marker = parseListMarker(listMatch.marker);
        const contentStart = listMatch.index + listMatch.marker.length;
        const contentEnd = index + 1 < matches.length ? matches[index + 1].index : paragraph.length;
        const item = {
            type: marker.type,
            options: marker.options,
            content: paragraph.slice(contentStart, contentEnd).trim(),
            children: []
        };
        const level = Math.min(marker.level, parentStack.length + 1);

        if (level === 1) {
            rootItems.push(item);
        } else {
            parentStack[level - 2].children.push(item);
        }

        parentStack.length = level;
        parentStack[level - 1] = item;
    });

    return rootItems;
}

function capitalizeListItemText(text) {
    return text.replace(/^\s*([a-záéíóúàèìòùâêîôûãõçñäëïöü])/i, (match, firstLetter) => firstLetter.toUpperCase());
}

function renderNestedLists(items, indentation = 0) {
    let html = '';
    let index = 0;

    while (index < items.length) {
        const listType = items[index].type;
        let groupEnd = index + 1;
        while (groupEnd < items.length && items[groupEnd].type === listType) groupEnd++;

        const group = items.slice(index, groupEnd);
        const optionsItem = group.find(item => item.options);
        const listOptions = listType === 'ol' && optionsItem
            ? parseOrderedListOptions(optionsItem.options)
            : null;
        let listStyle = listOptions ? listOptions.listStyle : '';
        let firstItemContent = group[0].content;

        if (listType === 'ol' && !listOptions) {
            const styleMatch = firstItemContent.match(/^\((x|X|i|I|0)\)\s*/);
            if (styleMatch) {
                const listStyles = {
                    x: 'lower-alpha',
                    X: 'upper-alpha',
                    i: 'lower-roman',
                    I: 'upper-roman',
                    0: 'decimal-leading-zero'
                };
                listStyle = listStyles[styleMatch[1]];
                firstItemContent = firstItemContent.slice(styleMatch[0].length);
            }
        }

        const indent = ' '.repeat(indentation);
        const itemIndent = `${indent}  `;
        const styleAttribute = listStyle ? ` style="list-style-type: ${listStyle};"` : '';
        const startAttribute = listOptions && listOptions.start !== null
            ? ` start="${listOptions.start}"`
            : '';
        html += `${indent}<${listType}${styleAttribute}${startAttribute}>\n`;

        group.forEach((item, itemIndex) => {
            const content = itemIndex === 0 ? firstItemContent : item.content;
            const nestedLists = item.children.length
                ? `\n${renderNestedLists(item.children, indentation + 4)}${itemIndent}`
                : '';
            html += `${itemIndent}<li>${converteInlineTags(capitalizeListItemText(content))}${nestedLists}</li>\n`;
        });

        html += `${indent}</${listType}>\n`;
        index = groupEnd;
    }

    return html;
}

// ::: 2 - PROCESSA OS PARÁGRAFOS ::: 
function processarParagrafos(paragraphs) {
    let photoNumber = 1;
    let contador = 1;
    
    paragraphs.forEach(paragraph => {

    // Se for uma tag <pre>, pula a remoção de espaços
    if (paragraph.startsWith('(pre)')) {
        const preContent = paragraph.replace('(pre)', ''); // Remove (pre) sem remover espaços
        
        // Simula o <pre> usando div com white-space
            htmlOutput += `<div style="white-space: pre-wrap;">${converteInlineTags(preContent)}</div>\n\n`;
            
    } 
    
    else if (paragraph.startsWith('(precode)')) {
        const precodeContent = paragraph
            .slice('(precode)'.length)
            .replace(/^\r?\n/, '')
            .replace(/\r?\n$/, '');
        htmlOutput += `<pre><code>${converteInlineTags(precodeContent)}</code></pre>\n\n`;
    }

    else if (paragraph.startsWith('(codeblock)')) {
        const codeblockContent = paragraph
            .slice('(codeblock)'.length)
            .replace(/^\r?\n/, '')
            .replace(/\r?\n$/, '');
        
        htmlOutput += `<div style="background: #ffffff; border: solid gray; border-width: 0.01em 0.01em 0.01em 0.8em; padding: 0.02em 0.6em; overflow: auto; width: auto;">\n\n`;
            
        htmlOutput += `  <pre style="margin: 0; line-height: 125%;">\n${converteHtmlToEntityNames(codeblockContent)}\n</pre>\n\n</div>\n\n`;
    }
    
    else {
        // Se não for <pre> remove quebras e espaços excessivos
        paragraph = limpaTexto(paragraph);

        // Converte hashtags em títulos ou mantém como parágrafo
        const convertedText = converteTitulos(paragraph);  
        
        // Detecta uma tabela e processa
        if (paragraph.startsWith('(table)') && paragraph.endsWith('(table)')) {
            
            const tableContent = paragraph.replace(/^\(table\)|\(table\)$/g, '').trim();
            const tableHtml = textToHtmlTable(tableContent);
            
            htmlOutput += tableHtml + '\n\n';
            

        } else if (paragraph.startsWith('(box)')) {
            // Remove o marcador (box) sem remover espaços
            const boxContent = paragraph.replace('(box)', '').trim();
            
            // Envolve o conteúdo com a tag <div>
            htmlOutput += `<div style="margin: 2rem 0rem; padding: 1rem 1rem 1rem 1rem; border: 2px solid #dfdfdf; background-color:#f2f2f2">\n\n  ${boxContent}`;

        } else if (paragraph.startsWith('(/box)')) {
            // Remove o marcador (/box) sem remover espaços
            const boxContent = paragraph.replace('(/box)', '').trim();
            
            // Envolve o conteúdo com a tag </div>
            htmlOutput += `${boxContent}</div>\n\n`;


        } else if (paragraph.startsWith('(block)')) {
            // Remove o marcador (block) sem remover espaços
            const blockquoteContent = paragraph.replace('(block)', '').trim();
            
            // Envolve o conteúdo com a tag <blockquote>
            htmlOutput += `<blockquote>\n\n${blockquoteContent}`;

        } else if (paragraph.startsWith('(/block)')) {
            // Remove o marcador (/block) sem remover espaços
            const blockquoteContent = paragraph.replace('(/block)', '').trim();
            
            // Envolve o conteúdo com a tag <blockquote>
            htmlOutput += `${blockquoteContent}</blockquote>\n\n`;
        
        } else if (paragraph.startsWith('(code)')) {
            // Remove o marcador (code) sem remover espaços
            const blockquoteContent = paragraph.replace('(code)', '').trim();
            
            // Envolve o conteúdo com a tag <code>
            htmlOutput += `<code>${blockquoteContent}</code><br>\n\n`;

        } 

            else if (paragraph.startsWith('(linha)')) {
            // Remove o marcador (linha) sem remover espaços
            const hrContent = paragraph.replace('(linha)', '').trim();
            
            // Insere a tag <hr>
            htmlOutput += `<hr>\n\n`;


        } else if (/^\((?:ul|ol)[ \t]*\d*(?:;[^)]*)?\)/.test(paragraph)) {
            htmlOutput += renderNestedLists(parseNestedListItems(paragraph)) + '\n';

        } else if (paragraph.startsWith('(img')) {
            const image = parseImageMarker(paragraph);
            if (!image) {
                htmlOutput += convertedText + '\n\n';
                return;
            }

            const autoFigureNumber = photoNumber++;
            const imgUrl = (image.url || '').trim();
            const imgFigureCaption = image.caption || 'Legenda da imagem';
            const imgDescription = image.description || '';
            const isPlaceholder = !imgUrl || imgUrl.toUpperCase() === 'URL';
            const imgBackgroundColor = (image.backgroundColor || 'yellow').replace(/^#/, '');
            const imgTextColor = (image.textColor || 'black').replace(/^#/, '');
            const placeholderWidth = encodeURIComponent(image.width || '500');
            const placeholderHeight = encodeURIComponent(image.height || '300');
            const placeholderUrl = `https://placehold.co/${placeholderWidth}x${placeholderHeight}/${encodeURIComponent(imgBackgroundColor)}/${encodeURIComponent(imgTextColor)}.png?text=${encodeURIComponent(imgFigureCaption)}`;
            const renderedUrl = isPlaceholder ? placeholderUrl : imgUrl;
            const imgAlt = image.alt || imgDescription || 'Descrição abaixo da imagem.';
            const imgAttributes = [
                ['alt', imgAlt],
                ['title', image.title],
                ['width', image.width],
                ['height', image.height],
                ['class', image.className],
                ...Object.entries(image.attributes || {})
            ]
                .filter(([, value]) => value)
                .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
                .join('');
            const imgFigureCaptionDestacado = destacarPalavras(escapeHtml(imgFigureCaption));
            const imgDescriptionDestacado = destacarPalavras(escapeHtml(imgDescription));
            const imageListId = contador++;

            htmlOutput += `<figure style="text-align: center;">\n\n`;
            htmlOutput += `  <img src="${escapeHtml(renderedUrl)}"${imgAttributes}>\n\n`;

            if (isPlaceholder) {
                htmlListaDeImagens += `<img src="${escapeHtml(renderedUrl)}"${imgAttributes}>\n\n`;
            } else {
                htmlListaDeImagens += `<a href="#${imageListId}" onclick="copiaUrl(this.querySelector('img').getAttribute('src'))"><img id="${imageListId}" src="${escapeHtml(imgUrl)}"${imgAttributes}></a>\n`;
            }

            htmlOutput += `  <p>Figura ${autoFigureNumber} - ${imgFigureCaptionDestacado}</p>\n\n`;

            const imgSource = image.source || (isPlaceholder ? '' : imgUrl);
            if (imgSource) {
                htmlOutput += `  <p><sub>Fonte: ${escapeHtml(imgSource)}</sub></p>\n\n`;
            }
            if (imgDescription) {
                htmlOutput += `  <p style="text-align: left;"><sub>Descrição da imagem: ${imgDescriptionDestacado}</sub></p>\n\n`;
            }

            htmlOutput += `</figure>\n\n`;

        } else {
            const alignmentMatch = paragraph.match(/^\(p;[ \t]*\(alinhar\)[ \t]*(centralizar|direita)[ \t]*\)/i);

            if (alignmentMatch) {
                const alignment = alignmentMatch[1].toLowerCase() === 'centralizar' ? 'center' : 'right';
                const paragraphContent = paragraph.slice(alignmentMatch[0].length).trim();
                htmlOutput += `<p style="text-align: ${alignment};">${converteInlineTags(paragraphContent)}</p>\n\n`;
            } else {
                // Adiciona o texto convertido no HTML
                htmlOutput += convertedText + '\n\n';
            }
        }
    }
});
    
    // Add references to the references div
    if (references.length > 0) {
        const referenciasDiv = document.getElementById('referencias');
        // Sort references alphabetically
        const sortedReferences = references.sort((a, b) => a.localeCompare(b, 'pt-BR'));
        referenciasDiv.innerHTML = '<ul>\n' + 
            sortedReferences.map(ref => `  <li>${ref}</li>`).join('\n') + 
            '\n</ul>';
    }
}

// FUNÇÃO PARA COPIAR A IMAGEM CORRETA PARA A ÁREA DE TRANSFERÊNCIA
function copiaUrl(url){
    // console.log(url);
    const tempInput = document.createElement('input');
    tempInput.value = url;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand('copy');
    document.body.removeChild(tempInput);
}


// ::: 3 - CONVERSÃO DE # EM TÍTULOS :::
function converteTitulos(text) {

    const textAjustado = limpaTexto(text);

    // O marcador final é opcional para manter compatibilidade com títulos antigos
    const titleRegex = /^(#{1,6})\s*(.+?)(?:\s+#{1,6})?$/;

    
    // Se o texto corresponder ao padrão de título, retorna a tag de título
    const match = textAjustado.match(titleRegex);
    if (match) {
        const level = match[1].length; // O número de hashtags define o nível do título
        const tituloFormatado = converteInlineTags(match[2]);
        return `<h${level}>${tituloFormatado.trim()}</h${level}>`;
    }

    // Se não for título, retorna o texto original
    return `<p>${converteInlineTags(text)}</p>`;
}


// Define o texto das teclas de atalhos e botões simultaneamente
const atalhos = {
    h1: {marcador: "# ", tecla: "1"},
    h2: {marcador: "## ", tecla: "2"},
    h3: {marcador: "### ", tecla: "3"},
    h4: {marcador: "#### ", tecla: "4"},
    h5: {marcador: "##### ", tecla: "5"},
    h6: {marcador: "###### ", tecla: "6"},
    // ul2: {marcador: "(ul) ", tecla: "a"},
    table: {marcador: "(table)", tecla: "b", prefixOnly: true},
    code: {marcador: "(code) ", tecla: "c"},
    precode: {marcador: "(precode) ", tecla: "ç", prefixOnly: true},
    ul: {marcador: "(ul) ", tecla: "d"},
    ol: {marcador: "(ol) ", tecla: "f"},
    th: {marcador: "(th)", tecla: "h"},
    img: {marcador: "(img)", tecla: "i"},
    thcentralizado: {marcador: "(th):", tecla: "j"},
    blockquote: {marcador: "(block) ", tecla: "k", prefixOnly: true},
    hr: {marcador: "(linha) ", tecla: "l"},
    codeblock: {marcador: "(codeblock) ", tecla: "n"},
    box: {marcador: "(box) ", tecla: "o", prefixOnly: true},
    pre: {marcador: "(pre) ", tecla: "p"},
    br: {marcador: "(br)", tecla: "q"},
    ref: {marcador: "(ref [ ])", tecla: "r", antes: "(ref [", depois: "])"},
    p: {marcador: "(p) ", tecla: "s"},
    sub: {marcador: "(sub)", tecla: "u"},
    strong: {marcador: "(st)", tecla: "x"},
    sup: {marcador: "(sup)", tecla: "y"},
    em: {marcador: "(em)", tecla: "z"},
}

// ::: COPIAR PARA ÁREA DE TRANSFERÊNCIA :::
function copyToClipboard(content) {
    const tempInput = document.createElement('textarea');
    tempInput.value = content;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand('copy');
    document.body.removeChild(tempInput);
}


// ::: COPIA TAGS DOS BOTÕES :::
document.getElementById('copyHtmlButton').addEventListener('click', () => {
    const htmlContent = document.querySelector('#htmlCodigo').textContent;
    copyToClipboard(htmlContent);
});


// ::: COPIAR CÓDIGOS, TEXTOS E TECLAS DE ATALHO :::
function copiarConteudoVisivel() {
    const htmlDiv = document.getElementById("htmlResultado");

    // Cria um intervalo de seleção
    const range = document.createRange();
    range.selectNodeContents(htmlDiv); // Seleciona todo o conteúdo visível da div

    // Limpa seleções anteriores
    const selection = window.getSelection();
    selection.removeAllRanges();

    // Adiciona o intervalo (o conteúdo da div) à seleção
    selection.addRange(range);

    // Executa o comando de cópia
    document.execCommand("copy");

    // Remove a seleção (opcional, para desfazer a seleção visível)
    selection.removeAllRanges();
}

// Evento de clique no botão para copiar
document.getElementById("copyTextButton").addEventListener("click", copiarConteudoVisivel);

// const textarea = document.getElementById('textInput');

// Função para inserir o marcador na posição atual do cursor
function insertTextAtCursor(text) {
    const startPos = textInput.selectionStart;
    const endPos = textInput.selectionEnd;

    // Insere o texto na posição atual do cursor
    const beforeText = textInput.value.substring(0, startPos);
    const afterText = textInput.value.substring(endPos, textInput.value.length);
    textInput.value = beforeText + text + afterText;

    // Reposiciona o cursor após o texto inserido
    textInput.selectionStart = textInput.selectionEnd = startPos + text.length;

    // Foco de volta para a área de texto
    textInput.focus();
    notifyTextInputChanged();
}

function notifyTextInputChanged() {
    textInput.dispatchEvent(new Event('input', { bubbles: true }));
}

function replaceTextRange(text, start, end) {
    textInput.setRangeText(text, start, end, 'end');
    notifyTextInputChanged();
}

function insertShortcutAtSelection(shortcut) {
    const start = textInput.selectionStart;
    const end = textInput.selectionEnd;

    if (start !== end && shortcut.prefixOnly) {
        const selectedText = textInput.value.slice(start, end);
        replaceTextRange(`${shortcut.marcador}${selectedText}`, start, end);
        textInput.focus();
        return;
    }

    if (start !== end && shortcut.antes && shortcut.depois) {
        const selectedText = textInput.value.slice(start, end);
        replaceTextRange(`${shortcut.antes}${selectedText}${shortcut.depois}`, start, end);
        textInput.focus();
        return;
    }

    insertTextAtCursor(shortcut.marcador);
}

document.querySelectorAll('#markerToolbar [data-marker-key]').forEach(button => {
    button.addEventListener('mousedown', event => event.preventDefault());
    button.addEventListener('click', () => {
        const shortcut = atalhos[button.dataset.markerKey];
        insertShortcutAtSelection(shortcut);
    });
});

// Definições das teclas de atalho
addEventListener('keydown', function(event){
    if (event.ctrlKey && event.key === 'Enter') {
        event.preventDefault(); // Evita o comportamento padrão
        generateText(); // Chama a função generateText()
    }
})


textInput.addEventListener('keydown', function(event) {
    
    if (event.altKey && event.ctrlKey && event.key.toLowerCase() === atalhos["p"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["p"]["marcador"] + '\n'); // Insere o texto "(p)"
    } 
    
    else if (event.altKey && event.key.toLowerCase() === atalhos["p"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["p"]["marcador"]); // Insere o texto "(p)"
    }
    
    if (event.ctrlKey && event.key === 'Enter') {
        event.preventDefault(); // Evita o comportamento padrão
        generateText(); // Chama a função generateText()
    }
    
    // Atalho de lista não ordenada foi para junto do código para substituir bullets por seleção de texto (abaixo)

    if (event.altKey && event.key.toLowerCase() === atalhos["precode"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertShortcutAtSelection(atalhos["precode"]);
    }
    
    if (event.altKey && event.key.toLowerCase() === atalhos["code"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["code"]["marcador"]); // Insere o texto "(code)"
    }
    
    if (event.altKey && event.key.toLowerCase() === atalhos["codeblock"]["tecla"]){
        event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["codeblock"]["marcador"]);
    }
                
    if (event.altKey && event.key.toLowerCase() === atalhos["pre"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["pre"]["marcador"] + '\n'); // Insere o texto "(pre)"
    }
    
    if (event.altKey && event.key.toLowerCase() === atalhos["br"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["br"]["marcador"]); // Insere o texto "(br)"
    }
    
    if (event.altKey && event.key.toLowerCase() === atalhos["hr"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["hr"]["marcador"]); // Insere o texto "(linha)"
    }
    
    if (event.altKey && event.key.toLowerCase() === atalhos["th"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["th"]["marcador"]); // Insere o texto "(th)"
    }
    
    if (event.altKey && event.key.toLowerCase() === atalhos["thcentralizado"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["thcentralizado"]["marcador"]); // Insere o texto "(th):"
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["strong"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["strong"]["marcador"]); // Insere o texto "(st)"
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["sub"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["sub"]["marcador"]); // Insere o texto "(sub)"
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["sup"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["sup"]["marcador"]); // Insere o texto "(sup)"
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["em"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["em"]["marcador"]); // Insere o texto "(em)"
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["h1"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["h1"]["marcador"]); // Insere o texto " #### "
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["h2"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["h2"]["marcador"]); // Insere o texto " #### "
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["h3"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["h3"]["marcador"]); // Insere o texto " #### "
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["h4"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["h4"]["marcador"]); // Insere o texto " #### "
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["h5"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["h5"]["marcador"]); // Insere o texto " ##### "
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["h6"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["h6"]["marcador"]); // Insere o texto " ##### "
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["img"]["tecla"]) {
        // event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["img"]["marcador"]); // Insere imagem
    }

    if (event.altKey && event.key === atalhos["table"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertShortcutAtSelection(atalhos["table"]);
    }

    if (event.altKey && event.key === atalhos["box"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertShortcutAtSelection(atalhos["box"]);
    } 

    if (event.altKey && event.key === atalhos["blockquote"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertShortcutAtSelection(atalhos["blockquote"]);
    } 

    if (event.altKey && event.ctrlKey && event.key === atalhos["ul"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        
        // Pega a posição de início e fim da seleção de texto
        let start = textInput.selectionStart;
        let end = textInput.selectionEnd;
        
        // O texto selecionado
        let selectedText = textInput.value.substring(start, end);
        
        // Substitui apenas o marcador no início de cada linha selecionada.
        const newText = selectedText.replace(/^[ \t]*[•-]+/gm, match =>
            match.replace(/[•-]+$/, "(ul)")
        );

        // Atualiza o conteúdo uma única vez, preservando o restante do texto.
        replaceTextRange(newText, start, end);
    } else if (event.altKey && event.key.toLowerCase() === atalhos["ul"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["ul"]["marcador"]); // Insere o texto "(ul)"
    }

    if (event.altKey && event.ctrlKey && event.key === atalhos["ol"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        
        // Pega a posição de início e fim da seleção de texto
        let start = textInput.selectionStart;
        let end = textInput.selectionEnd;
        
        // O texto selecionado
        let selectedText = textInput.value.substring(start, end);
        
        // Processa linhas individualmente para melhor controle
        let lines = selectedText.split('\n');
        let processedLines = lines.map(line => {
            // Casos a tratar:
            // 1. "10.Texto" ou "a.Texto" - número/letra seguido de ponto sem espaço
            // 2. "10. Texto" ou "a. Texto" - número/letra seguido de ponto com espaço
            // 3. "10)Texto" ou "a)Texto" - número/letra seguido de parêntese sem espaço
            // 4. "10) Texto" ou "a) Texto" - número/letra seguido de parêntese com espaço
            // 5. "10-Texto" ou "a-Texto" - número/letra seguido de hífen sem espaço
            // 6. "10- Texto" ou "a- Texto" - número/letra seguido de hífen com espaço
            // 7. "10 -Texto" ou "a -Texto" - número/letra, espaço e hífen sem espaço
            // 8. "10 - Texto" ou "a - Texto" - número/letra, espaço e hífen com espaço

            // Regex para número/letra + espaço + hífen (com ou sem espaço após)
            if (line.match(/^[ \t]*([a-zA-Z0-9]+)\s+-\s*/)) {
                return line.replace(/^[ \t]*([a-zA-Z0-9]+)\s+-\s*/, "(ol)");
            }
            // Regex para número/letra + ponto/parêntese/hífen (com ou sem espaço após)
            if (line.match(/^[ \t]*([a-zA-Z0-9]+)[\.\)\-]\s*/)) {
                return line.replace(/^[ \t]*([a-zA-Z0-9]+)[\.\)\-]\s*/, "(ol)");
            }
            // Caso nenhum padrão seja encontrado, retorna a linha sem alteração
            return line;
        });
        let newText = processedLines.join('\n');
        
        // Atualiza o conteúdo do textInput com o novo texto sem perder o restante do conteúdo
        replaceTextRange(newText, start, end);
    } else if (event.altKey && event.key.toLowerCase() === atalhos["ol"]["tecla"]) {
        event.preventDefault(); // Evita o comportamento padrão
        insertTextAtCursor(atalhos["ol"]["marcador"]); // Insere o texto "(ol)"
    }

    if (event.altKey && event.key.toLowerCase() === atalhos["ref"]["tecla"]) {
        event.preventDefault();
        
        // Get the selected text
        let start = textInput.selectionStart;
        let end = textInput.selectionEnd;
        let selectedText = textInput.value.substring(start, end);
        
        if (selectedText) {
            // If text is selected, wrap it in the reference markup
            let newText = `(ref [${selectedText}])`;
            replaceTextRange(newText, start, end);
        } else {
            // If no text is selected, insert the empty reference markup
            insertTextAtCursor(atalhos["ref"]["marcador"]);
        }
    }

    if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "l") {
        insertTextAtCursor(loremText[Math.floor(Math.random() * (loremText.length - 1))]);
    }
    
    if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "f") {
        const randomImageIndex = Math.floor(Math.random() * (randomImages.length - 1));
        insertTextAtCursor(`(img; (url) https://letrante.vercel.app/${randomImages[randomImagesCounter % (randomImages.length)]}.jpg)\n\n`);
        randomImagesCounter++;
    }


});

let randomImagesCounter = 0;

const randomImages = ['amazonia', 'folha', 'cidade', 'tiradentes'];

const loremText = ['Lorem ipsum dolor sit amet, consectetur adipiscing elit. Morbi dapibus scelerisque augue, egestas malesuada urna tempus ut. Aliquam volutpat est dui, eu venenatis risus tincidunt eget. Nunc maximus sapien et odio laoreet facilisis. ', 'Sed eleifend imperdiet massa, ac sollicitudin purus tincidunt a. Morbi a dui dictum tellus euismod lobortis. Nunc ut fringilla orci. Donec suscipit massa nec ante vestibulum, sit amet mollis neque congue. Proin nisi augue, mollis sit amet tempus ac, eleifend non nisl. ', 'Nam sit amet leo aliquet eros ultrices feugiat id id felis. Nullam sed dapibus purus. Morbi risus dui, elementum vitae nibh eget, commodo luctus nulla. Vestibulum placerat dui non risus dapibus, non sodales justo rutrum. Maecenas vel nisl metus. ', 'Suspendisse porttitor sit amet arcu non pulvinar. Mauris id felis rhoncus, varius nunc a, lobortis risus. Praesent non elit ac orci rhoncus vulputate. Orci varius natoque penatibus et magnis dis parturient montes, nascetur ridiculus mus. ', 'Aliquam imperdiet nunc leo, et porta ante sodales et. Maecenas ullamcorper libero ante, eget pharetra risus congue ac. Etiam efficitur condimentum odio et porttitor. Maecenas dapibus nunc ac orci vehicula placerat. Nulla ultrices pellentesque nisl non varius. ', 'Donec faucibus enim quis auctor sagittis. Nulla dolor est, vulputate ut elementum a, tristique nec tortor. Duis molestie placerat tortor vitae molestie. Aenean dictum tellus et hendrerit pretium. Maecenas congue felis ut lectus feugiat, ac tempus nisl porttitor. ', 'Cras massa nunc, aliquam vel semper sollicitudin, facilisis at nisl. Phasellus blandit ipsum at consectetur auctor. Ut egestas vestibulum diam in varius. Nulla feugiat lacus vel mollis consequat. Mauris lacinia ante vel luctus fermentum. ', 'Maecenas sed erat dictum, egestas risus non, suscipit ex. Maecenas nec lacus eu lorem varius interdum volutpat a tortor. Etiam ac aliquet felis, sit amet dignissim lacus. '];

// ::: FUNÇÃO PARA SALVAR O TRABALHO NO LOCAL STORAGE :::
function salvarTexto() {
    const text = textInput.value;
    localStorage.setItem('textoSalvo', text);
}

// Carregar o texto salvo ao abrir a página
function carregarTexto() {
    const textoSalvo = localStorage.getItem('textoSalvo');
    if (textoSalvo) {
        textInput.value = textoSalvo;
        notifyTextInputChanged();
    }
}

// Configurar o auto-salvamento a cada 5 segundos
setInterval(salvarTexto, 5000);

window.addEventListener('load', carregarTexto);


// ::: PROCESSA TABELA :::
function parseCell(cell) {
    let rowspanMatch = cell.match(/\(rowspan=(\d+)\)/);
    let colspanMatch = cell.match(/\(colspan=(\d+)\)/);
    let thMatch = cell.match(/\(th\)/);

    let rowspan = rowspanMatch ? parseInt(rowspanMatch[1]) : 1;
    let colspan = colspanMatch ? parseInt(colspanMatch[1]) : 1;
    let isHeader = thMatch ? true : false;

    cell = cell
        .replace(/\(rowspan=\d+\)/, "")
        .replace(/\(colspan=\d+\)/, "")
        .replace(/\(th\)/, "")
        .trim();

    let alignCenter = cell.startsWith(':');
    if (alignCenter) {
        cell = cell.slice(1).trim();
    }

    return { cell, rowspan, colspan, alignCenter, isHeader };
}

function textToHtmlTable(text, columnSeparator = ";", rowSeparator = ";;") {
    // Substitui "\;" por valores temporários que não interferem na separação
    text = text.replace(/\\;/g, "__ESCAPED_SEMICOLON__");
    text = text.replace(/\((ol[ \t]*\d*);([^)]*)\)/g, "($1__ESCAPED_LIST_OPTION_SEPARATOR__$2)");

    const rows = text.split(rowSeparator).map(row => row.trim());
    let html = "<table border='1' align='center'>\n";
    let table = [];

    rows.forEach((row, rowIndex) => {
        let cells = row.split(columnSeparator).map(cell => cell.trim());
        table[rowIndex] = table[rowIndex] || [];

        cells.forEach((cell, colIndex) => {
            let { cell: cellContent, rowspan, colspan, alignCenter, isHeader } = parseCell(cell);

            if (rowspan > 1) {
                for (let i = 0; i < rowspan; i++) {
                    table[rowIndex + i] = table[rowIndex + i] || [];
                    table[rowIndex + i][colIndex] = {
                        content: cellContent,
                        rowspan: rowspan,
                        colspan: colspan,
                        merged: i > 0,
                        alignCenter,
                        isHeader
                    };
                }
            } else {
                if (!table[rowIndex][colIndex]) {
                    table[rowIndex][colIndex] = {
                        content: cellContent,
                        rowspan: rowspan,
                        colspan: colspan,
                        merged: false,
                        alignCenter,
                        isHeader
                    };
                }
            }
        });
    });

    table.forEach(row => {
        html += "  <tr>\n";
        row.forEach(cell => {
            if (cell && !cell.merged) {
                let tag = cell.isHeader ? 'th' : 'td';
                let style = cell.alignCenter ? ' style="text-align: center;"' : '';
                const cellContent = cell.content.replace(/__ESCAPED_LIST_OPTION_SEPARATOR__/g, ';');
                const hasListMarker = new RegExp(LIST_MARKER_PATTERN.source).test(cellContent);
                const renderedCellContent = hasListMarker ? cellContent : converteInlineTags(cellContent);
                html += `    <${tag}${style}${cell.rowspan > 1 ? ` rowspan="${cell.rowspan}"` : ""}${cell.colspan > 1 ? ` colspan="${cell.colspan}"` : ""}>${renderedCellContent}</${tag}>\n`;
            }
        });
        html += "  </tr>\n";
    });

    html += "</table>";

    // Reverte os valores temporários para ";"
    html = html
        .replace(/__ESCAPED_SEMICOLON__/g, ";")
        .replace(/__ESCAPED_LIST_OPTION_SEPARATOR__/g, ";");
    // console.log(html);

    html = html.replace(/<(td|th)>(.*?)<\/\1>/g, (match, tag, content) => {
        const listMarker = new RegExp(LIST_MARKER_PATTERN.source).exec(content);
        if (!listMarker) return match;

        const beforeList = converteInlineTags(content.slice(0, listMarker.index));
        const listItems = parseNestedListItems(content.slice(listMarker.index));
        return `<${tag}>${beforeList}${renderNestedLists(listItems)}</${tag}>`;
    });

    return html;
}
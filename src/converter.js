import sharp from 'sharp';
import { readFileSync, writeFileSync, statSync, readdirSync } from 'fs';
import { extname, basename, join } from 'path';
import { parse as csvParse } from 'csv-parse/sync';
import { stringify as csvStringify } from 'csv-stringify/sync';
import { parse as yamlParse, stringify as yamlStringify } from 'yaml';
import { parseString as xmlParse, Builder as XmlBuilder } from 'xml2js';

export class FileConverter {
  constructor() {
    this.imageFormats = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'tiff', 'bmp'];
    this.dataFormats = ['json', 'csv', 'yaml', 'yml', 'xml'];
    this.textFormats = ['txt', 'md', 'html'];
  }

  async convert(inputPath, outputPath, options = {}) {
    const inputExt = extname(inputPath).slice(1).toLowerCase();
    const outputExt = extname(outputPath).slice(1).toLowerCase();

    if (this.imageFormats.includes(inputExt)) {
      return await this.convertImage(inputPath, outputPath, options);
    }

    if (this.dataFormats.includes(inputExt)) {
      return await this.convertData(inputPath, outputPath, options);
    }

    if (this.textFormats.includes(inputExt)) {
      return await this.convertText(inputPath, outputPath, options);
    }

    throw new Error(`Unsupported input format: ${inputExt}`);
  }

  async convertImage(inputPath, outputPath, options = {}) {
    const outputExt = extname(outputPath).slice(1).toLowerCase();
    let pipeline = sharp(inputPath);

    if (options.width || options.height) {
      pipeline = pipeline.resize(options.width, options.height, {
        fit: 'inside',
        withoutEnlargement: true,
      });
    }

    const quality = options.quality || 80;

    switch (outputExt) {
      case 'jpg':
      case 'jpeg':
        pipeline = pipeline.jpeg({ quality });
        break;
      case 'png':
        pipeline = pipeline.png({ quality });
        break;
      case 'webp':
        pipeline = pipeline.webp({ quality });
        break;
      case 'tiff':
        pipeline = pipeline.tiff({ quality });
        break;
      case 'bmp':
        pipeline = pipeline.bmp();
        break;
      default:
        throw new Error(`Unsupported output format: ${outputExt}`);
    }

    await pipeline.toFile(outputPath);
  }

  async convertData(inputPath, outputPath, options = {}) {
    const inputExt = extname(inputPath).slice(1).toLowerCase();
    const outputExt = extname(outputPath).slice(1).toLowerCase();

    const data = this.parseData(inputPath, inputExt, options);
    this.writeData(outputPath, outputExt, data, options);
  }

  parseData(inputPath, format, options = {}) {
    const content = readFileSync(inputPath, 'utf8');

    switch (format) {
      case 'json':
        return JSON.parse(content);

      case 'csv':
        return csvParse(content, {
          columns: true,
          skip_empty_lines: true,
          delimiter: options.delimiter || ',',
        });

      case 'yaml':
      case 'yml':
        return yamlParse(content);

      case 'xml':
        let result;
        xmlParse(content, (err, parsed) => {
          if (err) throw err;
          result = parsed;
        });
        return result;

      default:
        throw new Error(`Unsupported data format: ${format}`);
    }
  }

  writeData(outputPath, format, data, options = {}) {
    let content;

    switch (format) {
      case 'json':
        content = JSON.stringify(data, null, options.pretty ? 2 : 0);
        break;

      case 'csv':
        content = csvStringify(data, {
          header: true,
          delimiter: options.delimiter || ',',
        });
        break;

      case 'yaml':
      case 'yml':
        content = yamlStringify(data);
        break;

      case 'xml':
        const builder = new XmlBuilder();
        content = builder.buildObject(data);
        break;

      default:
        throw new Error(`Unsupported output format: ${format}`);
    }

    writeFileSync(outputPath, content, 'utf8');
  }

  async convertText(inputPath, outputPath, options = {}) {
    const content = readFileSync(inputPath, 'utf8');
    const outputExt = extname(outputPath).slice(1).toLowerCase();

    let output = content;

    if (outputExt === 'html') {
      output = this.textToHtml(content);
    }

    writeFileSync(outputPath, output, 'utf8');
  }

  textToHtml(text) {
    const lines = text.split('\n');
    const html = lines.map(line => {
      if (line.startsWith('#')) {
        const level = line.match(/^#+/)[0].length;
        const content = line.replace(/^#+\s*/, '');
        return `<h${level}>${content}</h${level}>`;
      }
      return `<p>${line}</p>`;
    }).join('\n');

    return `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n</head>\n<body>\n${html}\n</body>\n</html>`;
  }

  async batchConvert(pattern, outputFormat, options = {}) {
    const results = {
      success: 0,
      failed: 0,
      errors: [],
    };

    const dir = options.inputDir || '.';
    const files = readdirSync(dir);

    const regex = new RegExp(pattern.replace('*', '.*'));

    for (const file of files) {
      if (regex.test(file)) {
        try {
          const inputPath = join(dir, file);
          const outputName = basename(file, extname(file)) + '.' + outputFormat;
          const outputPath = join(options.outputDir || '.', outputName);

          await this.convert(inputPath, outputPath, options);
          results.success++;
        } catch (error) {
          results.failed++;
          results.errors.push({ file, error: error.message });
        }
      }
    }

    return results;
  }

  async getFileInfo(filePath) {
    const stats = statSync(filePath);
    const ext = extname(filePath).slice(1).toLowerCase();

    const info = {
      type: this.getFileType(ext),
      size: stats.size,
      format: ext,
    };

    if (this.imageFormats.includes(ext)) {
      const metadata = await sharp(filePath).metadata();
      info.dimensions = {
        width: metadata.width,
        height: metadata.height,
      };
    }

    return info;
  }

  getFileType(ext) {
    if (this.imageFormats.includes(ext)) return 'image';
    if (this.dataFormats.includes(ext)) return 'data';
    if (this.textFormats.includes(ext)) return 'text';
    return 'unknown';
  }
}

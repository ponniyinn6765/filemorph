#!/usr/bin/env node

import { Command } from 'commander';
import { FileConverter } from './converter.js';
import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const program = new Command();

program
  .name('filemorph')
  .description('Universal file format converter')
  .version('1.0.0');

program
  .command('convert')
  .description('Convert file from one format to another')
  .argument('<input>', 'Input file path')
  .argument('<output>', 'Output file path')
  .option('-q, --quality <number>', 'Quality for image conversion (1-100)', '80')
  .option('-w, --width <number>', 'Width for image resize')
  .option('-h, --height <number>', 'Height for image resize')
  .option('--delimiter <char>', 'CSV delimiter', ',')
  .option('--pretty', 'Pretty print JSON output')
  .action(async (input, output, options) => {
    try {
      const converter = new FileConverter();
      const inputPath = resolve(input);
      const outputPath = resolve(output);

      console.log(`Converting ${inputPath} to ${outputPath}...`);

      await converter.convert(inputPath, outputPath, {
        quality: parseInt(options.quality),
        width: options.width ? parseInt(options.width) : undefined,
        height: options.height ? parseInt(options.height) : undefined,
        delimiter: options.delimiter,
        pretty: options.pretty,
      });

      console.log('Conversion completed successfully');
    } catch (error) {
      console.error('Conversion failed:', error.message);
      process.exit(1);
    }
  });

program
  .command('batch')
  .description('Batch convert multiple files')
  .argument('<pattern>', 'Input file pattern (e.g., *.jpg)')
  .argument('<format>', 'Output format')
  .option('-o, --output <dir>', 'Output directory', '.')
  .option('-q, --quality <number>', 'Quality for image conversion', '80')
  .action(async (pattern, format, options) => {
    try {
      const converter = new FileConverter();
      const results = await converter.batchConvert(pattern, format, {
        outputDir: options.output,
        quality: parseInt(options.quality),
      });

      console.log(`Converted ${results.success} files successfully`);
      if (results.failed > 0) {
        console.error(`Failed to convert ${results.failed} files`);
      }
    } catch (error) {
      console.error('Batch conversion failed:', error.message);
      process.exit(1);
    }
  });

program
  .command('info')
  .description('Display file information')
  .argument('<file>', 'File path')
  .action(async (file) => {
    try {
      const converter = new FileConverter();
      const info = await converter.getFileInfo(resolve(file));

      console.log('File Information:');
      console.log(`  Type: ${info.type}`);
      console.log(`  Size: ${info.size} bytes`);
      console.log(`  Format: ${info.format}`);
      if (info.dimensions) {
        console.log(`  Dimensions: ${info.dimensions.width}x${info.dimensions.height}`);
      }
    } catch (error) {
      console.error('Failed to get file info:', error.message);
      process.exit(1);
    }
  });

program
  .command('formats')
  .description('List supported formats')
  .action(() => {
    console.log('Supported Formats:');
    console.log('\nImages:');
    console.log('  Input:  jpg, jpeg, png, gif, webp, tiff, bmp');
    console.log('  Output: jpg, png, webp, tiff, bmp');
    console.log('\nData:');
    console.log('  Input:  json, csv, yaml, yml, xml');
    console.log('  Output: json, csv, yaml, xml');
    console.log('\nDocuments:');
    console.log('  Input:  txt, md');
    console.log('  Output: txt, md, html');
  });

program.parse();

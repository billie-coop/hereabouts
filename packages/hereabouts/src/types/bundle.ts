/**
 * Very low-level access to the strings of one locale: its string table, one string per schema
 * offset, assembled from the imported locale data. Plain data; read it with
 * `bundleGet(bundle, offset)`.
 *
 * @public
 */
export interface PrimitiveBundle {
  readonly id: string;
  readonly language: string;
  readonly region: string;
  /** One string per offset; undefined where the offset's section was not imported. */
  readonly strings: readonly (string | undefined)[];
  /** Called for an offset whose section was not imported: throws, naming the import. */
  readonly missing?: (offset: number) => string;
}

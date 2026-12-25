import { GraphQLScalarType } from 'graphql';

/** Any JSON value, for data whose shape depends on the record. Only for results, not for inputs. */
export const JSONScalar = new GraphQLScalarType({
  name: 'JSON',
  description: 'Any JSON value',
});

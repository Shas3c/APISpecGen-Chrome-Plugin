class SchemaGenerator {
  static inferType(value) {
    if (value === null) return { type: 'null' };
    if (typeof value === 'boolean') return { type: 'boolean' };
    if (typeof value === 'number') {
      return Number.isInteger(value) ? { type: 'integer' } : { type: 'number' };
    }
    if (typeof value === 'string') {
      return this.inferStringType(value);
    }
    if (Array.isArray(value)) {
      return this.inferArrayType(value);
    }
    if (typeof value === 'object') {
      return this.inferObjectType(value);
    }
    return { type: 'string' };
  }

  static inferStringType(value) {
    // Date formats
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return { type: 'string', format: 'date' };
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
      return { type: 'string', format: 'date-time' };
    }
    
    // Email
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return { type: 'string', format: 'email' };
    }
    
    // URI
    if (/^https?:\/\//.test(value)) {
      return { type: 'string', format: 'uri' };
    }
    
    // UUID
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
      return { type: 'string', format: 'uuid' };
    }
    
    // Base64
    if (/^[A-Za-z0-9+/]*={0,2}$/.test(value) && value.length % 4 === 0) {
      return { type: 'string', format: 'byte' };
    }
    
    return { type: 'string' };
  }

  static inferArrayType(array) {
    if (array.length === 0) {
      return { type: 'array', items: { type: 'string' } };
    }
    
    const itemTypes = array.map(item => this.inferType(item));
    const uniqueTypes = [...new Set(itemTypes.map(t => JSON.stringify(t)))];
    
    if (uniqueTypes.length === 1) {
      return { type: 'array', items: itemTypes[0] };
    }
    
    // Mixed types - use anyOf
    return {
      type: 'array',
      items: {
        anyOf: uniqueTypes.map(t => JSON.parse(t))
      }
    };
  }

  static inferObjectType(obj) {
    const properties = {};
    const required = [];
    
    for (const [key, value] of Object.entries(obj)) {
      if (value !== null && value !== undefined) {
        properties[key] = this.inferType(value);
        required.push(key);
      }
    }
    
    return {
      type: 'object',
      properties,
      required: required.length > 0 ? required : undefined
    };
  }

  static generateSchema(data) {
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch {
        return { type: 'string' };
      }
    }
    
    return this.inferType(data);
  }

  static mergeSchemas(schema1, schema2) {
    if (!schema1) return schema2;
    if (!schema2) return schema1;
    
    // If types are different, create anyOf
    if (schema1.type !== schema2.type) {
      return {
        anyOf: [schema1, schema2]
      };
    }
    
    // Merge object schemas
    if (schema1.type === 'object' && schema2.type === 'object') {
      const properties = { ...schema1.properties };
      const required = new Set([...(schema1.required || [])]);
      
      // Merge properties
      for (const [key, value] of Object.entries(schema2.properties || {})) {
        if (properties[key]) {
          properties[key] = this.mergeSchemas(properties[key], value);
        } else {
          properties[key] = value;
        }
      }
      
      // Merge required fields (intersection)
      if (schema2.required) {
        schema2.required.forEach(field => {
          if (!required.has(field)) {
            required.delete(field);
          }
        });
      }
      
      return {
        type: 'object',
        properties,
        required: required.size > 0 ? Array.from(required) : undefined
      };
    }
    
    // Merge array schemas
    if (schema1.type === 'array' && schema2.type === 'array') {
      return {
        type: 'array',
        items: this.mergeSchemas(schema1.items, schema2.items)
      };
    }
    
    // For primitive types, return the more specific one
    return schema1.format ? schema1 : schema2;
  }

  static extractEnumValues(values) {
    const uniqueValues = [...new Set(values)];
    
    // Only create enum if we have reasonable number of unique values
    if (uniqueValues.length <= 10 && uniqueValues.length > 1) {
      return uniqueValues;
    }
    
    return null;
  }

  static addExample(schema, value) {
    if (!schema.examples) {
      schema.examples = [];
    }
    
    if (!schema.examples.includes(value)) {
      schema.examples.push(value);
      
      // Limit examples to prevent bloat
      if (schema.examples.length > 5) {
        schema.examples = schema.examples.slice(-5);
      }
    }
    
    // Set single example for better readability
    if (!schema.example && schema.examples.length > 0) {
      schema.example = schema.examples[0];
    }
    
    return schema;
  }
}

// Export for use in background script
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SchemaGenerator;
}
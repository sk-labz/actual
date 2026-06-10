import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgAdd, SvgTrash } from '@actual-app/components/icons/v1';
import { ResponsiveInput } from '@actual-app/components/input';
import { Select } from '@actual-app/components/select';
import { SpaceBetween } from '@actual-app/components/space-between';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { PossibleRoles } from 'loot-core/shared/user';
import { type Role, type RoleMapping } from 'loot-core/types/models';

import {
  Checkbox,
  FormField,
  FormLabel,
} from '@desktop-client/components/forms';

export const DEFAULT_ROLE_MAPPING: RoleMapping = {
  enabled: false,
  groupsAttribute: 'groups',
  defaultRole: 'BASIC',
  syncOnLogin: true,
  rules: [],
};

type RoleMappingEditorProps = {
  value?: RoleMapping;
  onChange: (value: RoleMapping) => void;
};

/**
 * Shared "group -> role mapping" editor, embedded in both OpenIdForm and
 * SamlForm. Lets admins map IdP group memberships (or SCIM group
 * displayNames) to Actual roles.
 */
export function RoleMappingEditor({ value, onChange }: RoleMappingEditorProps) {
  const { t } = useTranslation();
  const mapping = value ?? DEFAULT_ROLE_MAPPING;

  function update(patch: Partial<RoleMapping>) {
    onChange({ ...mapping, ...patch });
  }

  function updateRule(
    index: number,
    patch: Partial<RoleMapping['rules'][number]>,
  ) {
    update({
      rules: mapping.rules.map((rule, i) =>
        i === index ? { ...rule, ...patch } : rule,
      ),
    });
  }

  function removeRule(index: number) {
    update({ rules: mapping.rules.filter((_, i) => i !== index) });
  }

  function addRule() {
    update({ rules: [...mapping.rules, { group: '', role: 'BASIC' }] });
  }

  return (
    <View style={{ marginTop: 15 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          userSelect: 'none',
        }}
      >
        <Checkbox
          id="role-mapping-enabled-field"
          checked={mapping.enabled}
          onChange={() => update({ enabled: !mapping.enabled })}
        />
        <label
          htmlFor="role-mapping-enabled-field"
          style={{ userSelect: 'none' }}
        >
          <Trans>Map roles from group membership</Trans>
        </label>
      </View>
      <Text
        style={{
          ...styles.verySmallText,
          color: theme.pageTextLight,
          marginTop: 5,
        }}
      >
        <Trans>
          When enabled, a user&apos;s role is derived from their IdP groups (or
          SCIM groups) instead of being set manually.
        </Trans>
      </Text>

      {mapping.enabled && (
        <View style={{ marginTop: 10, gap: 10 }}>
          <FormField>
            <FormLabel
              title={t('Groups claim / attribute')}
              htmlFor="groups-attribute-field"
            />
            <ResponsiveInput
              id="groups-attribute-field"
              value={mapping.groupsAttribute}
              onChangeValue={groupsAttribute => update({ groupsAttribute })}
            />
            <Text
              style={{
                ...styles.verySmallText,
                color: theme.pageTextLight,
              }}
            >
              <Trans>
                The OIDC claim, SAML attribute, or SCIM group displayName that
                lists the user&apos;s groups.
              </Trans>
            </Text>
          </FormField>

          <SpaceBetween style={{ alignItems: 'flex-start' }}>
            <FormField style={{ flex: 1 }}>
              <FormLabel
                title={t('Default role')}
                htmlFor="default-role-field"
              />
              <Select
                id="default-role-field"
                options={Object.entries(PossibleRoles)}
                value={mapping.defaultRole}
                onChange={defaultRole =>
                  update({ defaultRole: defaultRole as Role })
                }
              />
            </FormField>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                userSelect: 'none',
                marginTop: 22,
              }}
            >
              <Checkbox
                id="sync-on-login-field"
                checked={mapping.syncOnLogin}
                onChange={() => update({ syncOnLogin: !mapping.syncOnLogin })}
              />
              <label
                htmlFor="sync-on-login-field"
                style={{ userSelect: 'none' }}
              >
                <Trans>Re-apply on every login</Trans>
              </label>
            </View>
          </SpaceBetween>

          <FormLabel title={t('Group → role rules (first match wins)')} />
          {mapping.rules.map((rule, index) => (
            <SpaceBetween key={index} style={{ alignItems: 'center' }}>
              <ResponsiveInput
                value={rule.group}
                placeholder={t('Group name')}
                onChangeValue={group => updateRule(index, { group })}
                style={{ flex: 1 }}
              />
              <Select
                options={Object.entries(PossibleRoles)}
                value={rule.role}
                onChange={role => updateRule(index, { role: role as Role })}
              />
              <Button
                variant="bare"
                aria-label={t('Remove rule')}
                onPress={() => removeRule(index)}
              >
                <SvgTrash width={12} height={12} />
              </Button>
            </SpaceBetween>
          ))}

          <Button
            variant="bare"
            onPress={addRule}
            style={{ alignSelf: 'flex-start' }}
          >
            <SvgAdd width={10} height={10} style={{ marginRight: 5 }} />
            <Trans>Add rule</Trans>
          </Button>
        </View>
      )}
    </View>
  );
}

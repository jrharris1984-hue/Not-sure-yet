import copy
import unittest
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from prompt_catalog import validate_prompt_catalog

class PromptCatalogTests(unittest.TestCase):
    def test_exact_field_policy_survives_save_and_rejects_non_boolean_values(self):
        value=self.library()
        for setting in [True,False]:
            value['sections'][0]['exact_fields']=setting
            self.assertEqual(validate_prompt_catalog(value),value)
        for setting in ['true',1,None,[]]:
            value['sections'][0]['exact_fields']=setting
            with self.assertRaisesRegex(ValueError,'true or false'):
                validate_prompt_catalog(value)
    def library(self):
        return {'sections':[{'key':'custom_lighting','title':'Lighting recipes','fields':[{'key':'custom_key','label':'Main light','type':'chips','options':[{'value':'custom_window','label':'Window light','keywords':'soft window light from the left','group':'Indoor'}]}]}]}
    def test_valid_library_normalizes_and_preserves_stable_identifiers(self):
        result=validate_prompt_catalog(self.library())
        self.assertEqual(result,self.library())
        self.assertEqual(validate_prompt_catalog({'sections':[]}),{'sections':[]})
    def test_rejects_duplicate_category_field_and_option_identifiers(self):
        for level in ['sections','fields','options']:
            value=self.library()
            target=value['sections'] if level=='sections' else value['sections'][0]['fields'] if level=='fields' else value['sections'][0]['fields'][0]['options']
            target.append(copy.deepcopy(target[0]))
            with self.assertRaises(ValueError):validate_prompt_catalog(value)
    def test_rejects_invalid_schema_and_oversized_keywords(self):
        for value in [None,{}, {'sections':'oops'}, {'sections':[None]}]:
            with self.assertRaises(ValueError):validate_prompt_catalog(value)
        value=self.library();value['sections'][0]['fields'][0]['options'][0]['keywords']='x'*12001
        with self.assertRaises(ValueError):validate_prompt_catalog(value)
    def test_rejects_reserved_identifiers_and_unknown_control_types(self):
        value=self.library();value['sections'][0]['key']='constructor'
        with self.assertRaises(ValueError):validate_prompt_catalog(value)
        value=self.library();value['sections'][0]['fields'][0]['type']='executable'
        with self.assertRaises(ValueError):validate_prompt_catalog(value)
    def test_full_scene_prompt_mode_and_long_wildcards_survive_validation(self):
        value=self.library()
        option=value['sections'][0]['fields'][0]['options'][0]
        option['keywords']='{amber|blue|green} (editorial portrait:1.2), '+'x'*2500
        option['prompt_mode']='replace'
        self.assertEqual(validate_prompt_catalog(value),value)
        option['prompt_mode']='execute'
        with self.assertRaisesRegex(ValueError,'Invalid prompt mode'):
            validate_prompt_catalog(value)

    def test_labels_and_keywords_are_text_not_code(self):
        value=self.library();value['sections'][0]['fields'][0]['options'][0]['keywords']='<script>example</script>'
        self.assertEqual(validate_prompt_catalog(value),value)

    def test_custom_coverage_behavior_survives_save_and_invalid_metadata_is_rejected(self):
        value={'sections':[{'key':'wardrobe','title':'Wardrobe','fields':[{'key':'exposure_mode','label':'Coverage','type':'chips','options':[{'value':'custom_wrap','label':'Fabric wrap','keywords':'soft fabric wrap','group':'','coverage_mode':'replace outfit'}]}]}]}
        self.assertEqual(validate_prompt_catalog(value),value)
        option=value['sections'][0]['fields'][0]['options'][0]
        for invalid in ['unknown', [], None]:
            option['coverage_mode']=invalid
            with self.assertRaises(ValueError):validate_prompt_catalog(value)

    def test_larger_prompt_libraries_are_supported_with_a_bounded_size(self):
        value=self.library()
        field=value['sections'][0]['fields'][0]
        field['options']=[{'value':f'custom_choice_{i}','label':f'Choice {i}','keywords':'x'*1000,'group':''} for i in range(100)]
        value['sections'][0]['fields']=[{**copy.deepcopy(field),'key':f'custom_field_{i}'} for i in range(6)]
        self.assertEqual(len(validate_prompt_catalog(value)['sections'][0]['fields']),6)
        value['sections'][0]['fields']=[{**copy.deepcopy(field),'key':f'custom_field_{i}'} for i in range(12)]
        with self.assertRaisesRegex(ValueError,'too large'):validate_prompt_catalog(value)

    def test_rules_preserve_user_wording_scope_and_disabled_state(self):
        value=self.library();value['rules']=[{'key':'custom_rule','label':'Avoid haze','text':'clear air without haze','kind':'positive','scope':'image','enabled':False}]
        self.assertEqual(validate_prompt_catalog(value),value)
        value['rules'][0]['enabled']='false'
        with self.assertRaises(ValueError):validate_prompt_catalog(value)


class PromptLibraryAssistantTests(unittest.IsolatedAsyncioTestCase):
    async def run_assistant(self, response, compact=False):
        import ast
        import json
        from unittest.mock import AsyncMock
        tree=ast.parse((Path(__file__).resolve().parents[1]/'server.py').read_text())
        node=next(n for n in tree.body if isinstance(n,ast.AsyncFunctionDef) and n.name=='ai_prompt_library')
        node.decorator_list=[]
        chat=AsyncMock(return_value=json.dumps(response))
        namespace={'PromptLibraryAssistBody':object,'openrouter_chat':chat,'extract_json':json.loads,'HTTPException':lambda status,detail:ValueError(detail)}
        exec(compile(ast.Module(body=[node],type_ignores=[]),'<assistant-test>','exec'),namespace)
        class Body:
            def model_dump_json(self):return '{"label":"Morning mist","keywords":"gentle mist"}'
        body=Body(); body.compact=compact
        return await namespace['ai_prompt_library'](body),chat
    async def test_returns_reviewable_phrase_and_instructs_model_to_preserve_selection(self):
        result,chat=await self.run_assistant({'keywords':'gentle morning mist'})
        self.assertEqual(result,{'keywords':'gentle morning mist'})
        self.assertIn('not a whole scene',chat.call_args.args[0])
        self.assertTrue(chat.call_args.kwargs['response_format_json'])
    async def test_compact_assistance_preserves_attributes_and_limits_length(self):
        result,chat=await self.run_assistant({'keywords':'morning mist'}, compact=True)
        self.assertEqual(result,{'keywords':'morning mist'})
        self.assertIn('retain every distinct',chat.call_args.args[0])
        with self.assertRaises(ValueError):await self.run_assistant({'keywords':'x'*501}, compact=True)

    async def test_rejects_malformed_empty_or_oversized_output(self):
        for response in [[],{}, {'keywords':''},{'keywords':['mist']},{'keywords':'x'*1501}]:
            with self.assertRaises(ValueError):await self.run_assistant(response)

class PromptCatalogSettingsTests(unittest.IsolatedAsyncioTestCase):
    async def setup_update(self):
        import ast
        from typing import Dict, Any
        from types import SimpleNamespace
        from unittest.mock import AsyncMock
        tree=ast.parse((Path(__file__).resolve().parents[1]/'server.py').read_text())
        node=next(n for n in tree.body if isinstance(n,ast.AsyncFunctionDef) and n.name=='update_settings')
        node.decorator_list=[]
        class Settings:
            def __init__(self,**doc):self.doc=doc
            def model_dump(self):return self.doc.copy()
        update=AsyncMock()
        namespace={'re': __import__('re'), 'Dict':Dict,'Any':Any,'Body':lambda *args,**kwargs:None,'get_settings':AsyncMock(return_value=Settings(comfyui_url='http://comfy:8188',ollama_text_model='my-model',prompt_catalog={'sections':[]})),
                   'Settings':Settings,'db':SimpleNamespace(settings=SimpleNamespace(update_one=update)),
                   'validate_prompt_catalog':validate_prompt_catalog,'HTTPException':lambda status,detail:ValueError(detail),'now_iso':lambda:'now'}
        exec(compile(ast.Module(body=[node],type_ignores=[]),'<settings-test>','exec'),namespace)
        return namespace['update_settings'], update
    async def test_persists_catalog_without_replacing_connection_or_assistant_settings(self):
        fn,update=await self.setup_update()
        library=PromptCatalogTests().library()
        result=await fn({'prompt_catalog':library})
        self.assertEqual(result.model_dump()['prompt_catalog'],library)
        written=update.call_args.args[1]['$set']
        self.assertEqual(written['comfyui_url'],'http://comfy:8188')
        self.assertEqual(written['ollama_text_model'],'my-model')
        self.assertEqual(written['prompt_catalog'],library)
    async def test_invalid_catalog_is_rejected_before_database_write(self):
        fn,update=await self.setup_update()
        with self.assertRaises(ValueError):await fn({'prompt_catalog':{'sections':'invalid'}})
        update.assert_not_awaited()


class BuilderWorkflowVisibilitySettingsTests(unittest.IsolatedAsyncioTestCase):
    setup_update = PromptCatalogSettingsTests.setup_update
    async def test_visibility_saves_deduplicated_ids_without_changing_other_settings(self):
        handler,update=await self.setup_update()
        result=await handler({'builder_hidden_workflow_ids':['one','two','one']})
        self.assertEqual(result.doc['builder_hidden_workflow_ids'],['one','two'])
        self.assertEqual(result.doc['ollama_text_model'],'my-model')
        update.assert_awaited_once()

    async def test_invalid_visibility_is_rejected_before_persistence(self):
        for hidden in [None,'one',[1],[''],['x'*201]]:
            handler,update=await self.setup_update()
            with self.assertRaises(ValueError):
                await handler({'builder_hidden_workflow_ids':hidden})
            update.assert_not_awaited()

class CompactCatalogTests(unittest.TestCase):
    def test_short_wording_survives_save_and_roundtrip(self):
        library = PromptCatalogTests().library()
        option = library['sections'][0]['fields'][0]['options'][0]
        option.update(short='left window light', short_tags='window_light, from_left')
        result = validate_prompt_catalog(library)
        self.assertEqual(result, library)
        self.assertEqual(validate_prompt_catalog(result), result)

    def test_rejects_invalid_short_wording(self):
        for field in ['short', 'short_tags']:
            for value in [None, 12, 'x' * 501]:
                library = PromptCatalogTests().library()
                library['sections'][0]['fields'][0]['options'][0][field] = value
                with self.assertRaises(ValueError):
                    validate_prompt_catalog(library)

class BuilderPromptFormatSettingsTests(unittest.IsolatedAsyncioTestCase):
    setup_update = PromptCatalogSettingsTests.setup_update
    async def test_format_persists_without_replacing_connection_settings(self):
        for mode in ['detailed','compact','scene','ollama']:
            handler,update=await self.setup_update()
            result=await handler({'builder_prompt_format':mode})
            self.assertEqual(result.doc['builder_prompt_format'],mode)
            self.assertEqual(result.doc['comfyui_url'],'http://comfy:8188')
            update.assert_awaited_once()
    async def test_invalid_format_never_persists(self):
        for mode in ['bogus',False,12]:
            handler,update=await self.setup_update()
            with self.assertRaises(ValueError):await handler({'builder_prompt_format':mode})
            update.assert_not_awaited()
    async def test_legacy_unset_preference_does_not_break_settings_saves(self):
        handler,update=await self.setup_update()
        await handler({'builder_prompt_format':None})
        self.assertNotIn('builder_prompt_format',update.call_args.args[1]['$set'])


class SavedPhotoshootPlanSettingsTests(unittest.IsolatedAsyncioTestCase):
    setup_update = PromptCatalogSettingsTests.setup_update

    async def test_new_expressions_and_foot_level_camera_persist(self):
        for expression in ['smoldering', 'playful']:
            handler, update = await self.setup_update()
            preset = self.preset(camera_match='foot level', camera_pose_angle='front', camera_angle='foot level')
            preset['sequence'][0]['expression'] = expression
            result = await handler({'custom_photoshoot_presets': [preset]})
            shot = result.doc['custom_photoshoot_presets'][0]['sequence'][0]
            self.assertEqual(shot['expression'], expression)
            self.assertEqual(shot['camera_match'], 'foot level')
            self.assertEqual(shot['camera_angle'], 'foot level')
            update.assert_awaited_once()

    def preset(self, **extra):
        return {'key': 'custom_saved', 'label': 'Saved shoot', 'category': 'Saved plans', 'sequence': [dict(title='Hero', framing='full body', expression='smile', **extra)]}

    async def test_exact_plan_survives_settings_roundtrip(self):
        handler, update = await self.setup_update()
        preset = self.preset(pose_prompt='standing with arms folded', pose_label='Folded arms', camera_pose_angle='profile', camera_angle='low')
        result = await handler({'custom_photoshoot_presets': [preset]})
        shot = result.doc['custom_photoshoot_presets'][0]['sequence'][0]
        self.assertEqual(shot['pose_prompt'], 'standing with arms folded')
        self.assertEqual(shot['pose_label'], 'Folded arms')
        self.assertEqual(shot['camera_pose_angle'], 'profile')
        self.assertEqual(shot['camera_angle'], 'low')
        self.assertEqual(result.doc['comfyui_url'], 'http://comfy:8188')
        update.assert_awaited_once()

    async def test_empty_captured_fields_stay_distinct_from_automatic_families(self):
        handler, _ = await self.setup_update()
        result = await handler({'custom_photoshoot_presets': [self.preset(pose_prompt='', camera_pose_angle='', camera_angle='')]})
        shot = result.doc['custom_photoshoot_presets'][0]['sequence'][0]
        self.assertIn('pose_prompt', shot)
        self.assertIn('camera_pose_angle', shot)
        handler, _ = await self.setup_update()
        result = await handler({'custom_photoshoot_presets': [self.preset()]})
        self.assertNotIn('pose_prompt', result.doc['custom_photoshoot_presets'][0]['sequence'][0])

    async def test_invalid_captured_values_never_write_settings(self):
        for extra in [dict(pose_prompt='x' * 2001), dict(camera_pose_angle='bad', camera_angle='low'), dict(camera_pose_angle='front', camera_angle='')]:
            handler, update = await self.setup_update()
            with self.assertRaises(ValueError):
                await handler({'custom_photoshoot_presets': [self.preset(**extra)]})
            update.assert_not_awaited()
